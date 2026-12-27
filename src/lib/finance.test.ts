// The words and the arithmetic of the money pages, on invented figures. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  NOBODY,
  type Plan,
  aheadWords,
  bareMoney,
  categoriesOf,
  change,
  changeWords,
  comparedMonths,
  comparedWith,
  comparedWords,
  comparisons,
  completeMonths,
  firstMonths,
  forecast,
  inPeriod,
  lastTwelve,
  leftOver,
  listOf,
  median,
  monthRange,
  monthSpan,
  monthsSpan,
  monthsAfter,
  monthsOf,
  moreOrLess,
  orderPlans,
  payerChoices,
  payerParam,
  noneLast,
  payersWords,
  periodParams,
  periodState,
  periodWords,
  readPayer,
  readPeriod,
  repeatMonths,
  repetition,
  share,
  sharedMonths,
  sameDays,
  sharedWhy,
  shareText,
  uncomparedWords,
  untilTodayWords,
  shiftPeriod,
  shortAmount,
  signedMoney,
  spanWords,
  whatMoved,
  yearRange,
} from "./finance.ts";

test("a period in words", () => {
  assert.equal(periodWords(monthRange("2031-12")), "dezembro de 2031");
  assert.equal(periodWords(monthRange("2032-02")), "fevereiro de 2032");
  assert.equal(periodWords(yearRange(2030)), "2030");
  assert.equal(periodWords({ from: "2031-03-01", to: "2031-08-31" }), "mar a ago de 2031");
  assert.equal(periodWords({ from: "2031-03-01", to: "2031-08-15" }), "01/03/2031 a 15/08/2031");
  assert.equal(periodWords({ from: "2030-11-01", to: "2031-02-28" }), "01/11/2030 a 28/02/2031");
});

test("a period in the address, and back", () => {
  const back = (p: { from: string; to: string }) => readPeriod((k) => periodParams(p)[k] ?? "", "2031-05-10");
  assert.deepEqual(periodParams(monthRange("2031-04")), { mes: "2031-04" });
  assert.deepEqual(periodParams({ from: "2031-04-01", to: "2031-04-29" }), { inicio: "2031-04-01", fim: "2031-04-29" });
  for (const p of [monthRange("2032-02"), yearRange(2030), { from: "2030-11-07", to: "2031-02-03" }]) assert.deepEqual(back(p), p);
});

test("an address that cannot be opens the current month", () => {
  const read = (params: Record<string, string>) => readPeriod((k) => params[k] ?? "", "2031-05-10");
  const now = { from: "2031-05-01", to: "2031-05-31" };
  assert.deepEqual(read({}), now);
  assert.deepEqual(read({ mes: "2031-13" }), now);
  assert.deepEqual(read({ mes: "9999-12" }), now);
  assert.deepEqual(read({ inicio: "2031-03-10", fim: "2031-03-01" }), now);
  assert.deepEqual(read({ inicio: "2031-02-30", fim: "2031-03-01" }), now);
});

test("a page may start with another period: an address without one, or with one that cannot be, gives that", () => {
  const twelve = lastTwelve("2031-05-10");
  const read = (params: Record<string, string>) => readPeriod((k) => params[k] ?? "", "2031-05-10", twelve);
  assert.deepEqual(read({}), twelve);
  assert.deepEqual(read({ mes: "2031-13" }), twelve);
  assert.deepEqual(read({ mes: "2031-02" }), { from: "2031-02-01", to: "2031-02-28" });
});

test("the arrows move by a month or a year, and by nothing else", () => {
  assert.deepEqual(shiftPeriod(monthRange("2031-01"), -1), monthRange("2030-12"));
  assert.deepEqual(shiftPeriod(yearRange(2031), 1), yearRange(2032));
  assert.equal(shiftPeriod({ from: "2031-03-01", to: "2031-04-30" }, 1), null);
});

test("the months of a period, and the last twelve", () => {
  assert.deepEqual(monthsOf({ from: "2030-11-20", to: "2031-01-02" }), ["2030-11", "2030-12", "2031-01"]);
  assert.deepEqual(lastTwelve("2031-03-14"), { from: "2030-04-01", to: "2031-03-31" });
});

test("a period after what happened in it", () => {
  assert.equal(inPeriod(monthRange("2031-12")), "em dezembro de 2031");
  assert.equal(inPeriod(yearRange(2030)), "em 2030");
  assert.equal(inPeriod({ from: "2031-03-01", to: "2031-08-31" }), "de mar a ago de 2031");
  assert.equal(inPeriod({ from: "2031-03-01", to: "2031-08-15" }), "de 01/03/2031 a 15/08/2031");
});

test("what a month still to come is made of", () => {
  assert.equal(aheadWords({ items: 1, others: 0 }), "em 1 parcela");
  assert.equal(aheadWords({ items: 4, others: 0 }), "em 4 parcelas");
  assert.equal(aheadWords({ items: 5, others: 1 }), "em 4 parcelas e 1 outro lançamento");
  assert.equal(aheadWords({ items: 2, others: 2 }), "em 2 lançamentos");
});

test("the orders of the purchases in instalments", () => {
  const plan = (plan_id: string, last_on: string, installment_amount: number, remaining: number, remaining_amount: number) =>
    ({ plan_id, description: `Plano ${plan_id}`, last_on, installment_amount, remaining, remaining_amount }) as Plan;
  const rows = [plan("a", "2031-09-01", 20, 3, 60), plan("b", "2031-07-01", 35.5, 1, 35.5), plan("c", "2031-02-01", 90, 0, 0), plan("d", "2031-09-01", 20, 3, 60), plan("e", "2031-04-01", 5, 0, 0)];
  const ids = (order: Parameters<typeof orderPlans>[1], of = rows) => orderPlans(of, order).map((p) => p.plan_id).join("");
  assert.equal(ids("termina"), "badec");
  assert.equal(ids("parcela"), "cbade");
  assert.equal(ids("pagar"), "adbec");
  // The same whatever the order they came in, and the rows themselves stay as they were.
  for (const order of ["termina", "parcela", "pagar"] as const) assert.equal(ids(order, [...rows].reverse()), ids(order));
  assert.equal(rows.map((p) => p.plan_id).join(""), "abcde");
});

test("the same day a month later, or the last one of a shorter month", () => {
  const later = (date: string) => monthsAfter(date, 1);
  assert.equal(later("2031-05-09"), "2031-06-09");
  assert.equal(later("2031-12-31"), "2032-01-31");
  assert.equal(later("2031-01-31"), "2031-02-28");
  assert.equal(later("2032-01-31"), "2032-02-29");
  assert.equal(later("2032-01-29"), "2032-02-29");
  assert.equal(later("2032-02-29"), "2032-03-29");
  assert.equal(later("2031-03-31"), "2031-04-30");
  assert.equal(later("2031-04-30"), "2031-05-30");
  assert.equal(monthsAfter("2031-08-31", 12), "2032-08-31");
  assert.equal(monthsAfter("2032-02-29", 12), "2033-02-28");
});

test("a repetition: how many months, and whether on the last day of each", () => {
  assert.deepEqual(repetition("2031-05-07", "2031-06"), { times: 2, monthEnd: false });
  assert.deepEqual(repetition("2031-05-07", "2032-05"), { times: 13, monthEnd: false });
  // From the last day of a month, long or short, each falls on the last day of its own.
  assert.deepEqual(repetition("2031-10-31", "2032-03"), { times: 6, monthEnd: true });
  assert.deepEqual(repetition("2031-04-30", "2031-06"), { times: 3, monthEnd: true });
  assert.deepEqual(repetition("2031-05-30", "2031-06"), { times: 2, monthEnd: false });
  // The 28th of February is the last day but in a leap year.
  assert.deepEqual(repetition("2031-02-28", "2031-03"), { times: 2, monthEnd: true });
  assert.deepEqual(repetition("2032-02-28", "2032-03"), { times: 2, monthEnd: false });
  assert.deepEqual(repetition("2032-02-29", "2032-03"), { times: 2, monthEnd: true });
  assert.equal(repeatMonths("2031-05-07").at(-1), "2032-05");
  // Its own month, one before it, one too far away, and what is no month.
  for (const until of ["2031-05", "2031-04", "2032-06", "", "x"]) assert.equal(repetition("2031-05-07", until), null);
});

test("shares and signs", () => {
  assert.equal(share(1, 3), 33);
  assert.equal(share(5, 0), null);
  assert.equal(shareText(0.4, 100), "menos de 1%");
  assert.equal(shareText(0, 100), "0%");
  assert.equal(signedMoney(12.5), "+R$ 12,50");
  assert.equal(signedMoney(-12.5), "-R$ 12,50");
  assert.equal(bareMoney(-1234.5), "-1.234,50");
});

test("what was left, or missing", () => {
  assert.deepEqual(leftOver(10.1, 10.2), { label: "Faltou", value: -0.1, text: "R$ 0,10", missing: true });
  assert.equal(leftOver(5, 5).label, "Sobrou");
});

test("the amount beside a line of a chart", () => {
  assert.deepEqual([800, 1500, 10000, -2500000].map(shortAmount), ["800", "1,5 mil", "10 mil", "-2,5 mi"]);
});

test("which months two years are compared by", () => {
  const complete = "2031-08-31";
  assert.deepEqual(comparedMonths(2030, 2029, "2031-06-10", complete), { count: 12, cut: false });
  // The current year: the month that is not over does not count, on its last day either.
  assert.deepEqual(comparedMonths(2031, 2030, "2031-06-10", complete), { count: 5, cut: false });
  assert.deepEqual(comparedMonths(2031, 2030, "2031-06-30", complete), { count: 5, cut: false });
  assert.deepEqual(comparedMonths(2031, 2030, "2031-07-01", complete), { count: 6, cut: false });
  // With the end of the complete records inside it, on the last day of a month or not.
  assert.deepEqual(comparedMonths(2031, 2030, "2031-11-10", complete), { count: 8, cut: true });
  assert.deepEqual(comparedMonths(2031, 2030, "2031-11-10", "2031-08-30"), { count: 7, cut: true });
  // A year after it, a year to come, and January.
  assert.deepEqual(comparedMonths(2032, 2031, "2032-05-10", complete), { count: 0, cut: true });
  assert.deepEqual(comparedMonths(2032, 2031, "2031-06-10", complete), { count: 0, cut: false });
  assert.deepEqual(comparedMonths(2031, 2030, "2031-01-20", complete), { count: 0, cut: false });
  // The year compared with is held to the same.
  assert.deepEqual(comparedMonths(2030, 2031, "2031-11-10", complete), { count: 8, cut: true });
});

test("two years are compared only by the months that have records in both", () => {
  const of = (year: number, ...months: number[]) => months.map((m) => ({ month: `${year}-${String(m).padStart(2, "0")}` }));
  const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  // A year that begins in October against a whole one, whichever is asked for first.
  const late = [...of(2030, 10, 11, 12), ...of(2031, ...all)];
  assert.deepEqual(sharedMonths(late, 2031, 2030, 12), { months: [10, 11, 12], inARow: true });
  assert.deepEqual(sharedMonths(late, 2030, 2031, 12), { months: [10, 11, 12], inARow: true });
  // Only the first `count` may be compared: before October there is none.
  assert.deepEqual(sharedMonths(late, 2031, 2030, 9), { months: [], inARow: false });
  assert.deepEqual(sharedMonths(late, 2031, 2030, 10), { months: [10], inARow: true });
  assert.deepEqual(sharedMonths([...of(2030, 1, 3, 4), ...of(2031, 1, 2, 3, 4)], 2031, 2030, 6), { months: [1, 3, 4], inARow: false });
  assert.deepEqual(sharedMonths([...of(2030, ...all), ...of(2031, ...all)], 2031, 2030, 6), { months: [1, 2, 3, 4, 5, 6], inARow: true });
  assert.deepEqual(sharedMonths([], 2031, 2030, 12), { months: [], inARow: false });
  assert.deepEqual([[10], [10, 11, 12], [1, 3], [1, 3, 4], [1, 2, 3, 4, 5, 6]].map(monthsSpan), ["em outubro", "de outubro a dezembro", "em janeiro e março", "em janeiro, março e abril", monthSpan(6)]);
});

test("the compared months in words, and their totals", () => {
  assert.equal(monthSpan(1), "em janeiro");
  assert.equal(monthSpan(6), "de janeiro a junho");
  assert.deepEqual([["a"], ["a", "b"], ["a", "b", "c"]].map(listOf), ["a", "a e b", "a, b e c"]);
  assert.deepEqual(firstMonths([{ month: "2031-02", spent: 5, received: 7 }], 2031, 2), [
    { month: "2031-01", spent: 0, received: 0 },
    { month: "2031-02", spent: 5, received: 7 },
  ]);
});

test("a change, and no percentage from zero", () => {
  assert.deepEqual(change(200, 250.5), { value: 50.5, percent: 25 });
  assert.deepEqual(change(0, 10), { value: 10, percent: null });
  assert.equal(changeWords(200, 150), "caiu 25%");
  assert.equal(changeWords(1000, 1001), "subiu menos de 1%");
  assert.equal(changeWords(5, 5), "igual");
  assert.equal(changeWords(0, 5), null);
  assert.equal(moreOrLess(-20, 10.1), "R$ 30,10 a mais");
  assert.equal(moreOrLess(10, 10), "igual");
});

test("the categories, from the largest rise to the largest fall", () => {
  const rows = (o: Record<string, number>) => Object.entries(o).map(([label, total]) => ({ label, total, items: 1 }));
  const moved = whatMoved(rows({ a: 100, b: 50, gone: 80 }), rows({ a: 110, b: 20, fresh: 30 }));
  assert.deepEqual(moved.map((m) => [m.label, m.value, m.percent]), [["fresh", 30, null], ["a", 10, 10], ["b", -30, 60], ["gone", -80, 100]]);
  assert.deepEqual([moved[0].before, moved[3].after], [null, null]);
});

test("who paid: the ones with no name last, whatever their amount, the others as they came", () => {
  const rows = [{ label: "", total: 900, items: 2 }, { label: "Fonte", total: 50, items: 1 }, { label: "Outra", total: 7, items: 1 }];
  assert.deepEqual(noneLast(rows).map((r) => r.label), ["Fonte", "Outra", ""]);
  assert.deepEqual(noneLast([]), []);
});

test("how many paid, and what has no name", () => {
  const row = (label: string, items = 1) => ({ label, total: 10, items });
  assert.equal(payersWords([row("Fonte")]), "1 pagador");
  assert.equal(payersWords([row("Fonte", 4), row("Outra"), row("", 2)]), "2 pagadores e 2 recebimentos sem pagador");
  assert.equal(payersWords([row("")]), "1 recebimento sem pagador");
  assert.equal(payersWords([]), "");
});

test("who paid in an address, and back; the incomes with no payer too", () => {
  for (const payer of ["Fonte Azul", "", null]) assert.equal(readPayer(payerParam(payer) ?? ""), payer);
  assert.equal(payerParam(undefined), null);
});

test("who to choose from: the names, the one in use as the address writes it, and nobody last", () => {
  const nobody = { value: NOBODY, label: "Sem pagador" };
  assert.deepEqual(payerChoices(["Fonte Azul", "Mar"], null), [{ value: "Fonte Azul", label: "Fonte Azul" }, { value: "Mar", label: "Mar" }, nobody]);
  assert.deepEqual(payerChoices(["Fonte Azul", "Mar"], "fonte AZUL"), [{ value: "fonte AZUL", label: "Fonte Azul" }, { value: "Mar", label: "Mar" }, nobody]);
  assert.deepEqual(payerChoices(["Fonte Azul"], "Fonte"), [{ value: "Fonte", label: "Fonte" }, { value: "Fonte Azul", label: "Fonte Azul" }, nobody]);
  assert.deepEqual(payerChoices([], ""), [nobody]);
});

test("the median", () => {
  assert.equal(median([30, 10, 20]), 20);
  assert.equal(median([10, 40, 20, 1000]), 30);
  assert.equal(median([0.01, 0.02]), 0.02);
  assert.equal(median([7]), 7);
});

test("the months that may be said to be complete: over, from January of last year, and the saved one", () => {
  assert.deepEqual(completeMonths("2031-03-14", "2030-11-30"), ["2031-02", "2031-01", "2030-12", "2030-11", "2030-10", "2030-09", "2030-08", "2030-07", "2030-06", "2030-05", "2030-04", "2030-03", "2030-02", "2030-01"]);
  // In January, only those of last year; and one saved long ago is still there to be seen.
  assert.equal(completeMonths("2031-01-31", "2030-12-31")[0], "2030-12");
  assert.deepEqual(completeMonths("2031-01-31", "2029-05-31").slice(-2), ["2030-01", "2029-05"]);
  assert.equal(completeMonths("2031-01-31", "2030-06-30").length, 12);
});

test("the forecast: its basis, its middle, its range", () => {
  const spent = [100, 900, 120, 110, 130, 5000, 90, 1];
  const every = spent.map((s, i) => ({ month: `2031-0${i + 1}`, spent: s, received: 200 }));
  const f = forecast(every, "2031-09-05", "2031-07-31");
  // Not August, after the complete records; not January, the seventh.
  assert.deepEqual(f?.months, ["2031-02", "2031-03", "2031-04", "2031-05", "2031-06", "2031-07"]);
  assert.deepEqual([f?.received, f?.spent, f?.lowest, f?.highest, f?.left, f?.year], [200, 125, 90, 5000, 75, 900]);
  // A month without rows between two that have counts as zero.
  assert.equal(forecast([every[0], every[3]], "2031-05-01", "2031-12-31")?.lowest, 0);
  assert.equal(forecast(every, "2031-03-31", "2031-12-31"), null);
  assert.equal(forecast(every.slice(5), "2031-09-05", "2031-07-31"), null);
  assert.equal(forecast([], "2031-09-05", "2031-07-31"), null);
  assert.equal(spanWords(f!.months), "fevereiro a julho de 2031");
  assert.equal(spanWords(["2030-12", "2031-01"]), "dezembro de 2030 a janeiro de 2031");
});

test("a period that is over, under way or still to come", () => {
  const march = monthRange("2031-03");
  assert.equal(periodState(march, "2031-02-28"), "ahead");
  assert.equal(periodState(march, "2031-03-01"), "current");
  assert.equal(periodState(march, "2031-03-31"), "current");
  assert.equal(periodState(march, "2031-04-01"), "past");
  assert.equal(periodState(yearRange(2031), "2031-04-01"), "current");
});

test("the categories to choose from: of one kind, active or kept, by name", () => {
  const c = (id: string, kind: "expense" | "income", name: string, is_active = true) => ({ id, kind, name, is_active, subcategories: [] });
  const all = [c("1", "expense", "Zelo"), c("2", "expense", "Água"), c("3", "income", "Outros"), c("4", "expense", "Outros"), c("5", "expense", "Barco", false), c("6", "expense", "Antiga", false)];
  assert.deepEqual(categoriesOf(all, "expense").map((x) => x.id), ["2", "4", "1"]);
  assert.deepEqual(categoriesOf(all, "expense", (x) => x.id === "5").map((x) => x.id), ["2", "5", "4", "1"]);
  assert.deepEqual(categoriesOf(all, "income").map((x) => x.id), ["3"]);
});

test("a month against another: more, less, the same, and what has no percentage", () => {
  const words = (before: number, after: number) => comparedWords(before, after, "março");
  assert.deepEqual(words(200, 250), { way: "more", text: "25% a mais", than: "que março" });
  assert.deepEqual(words(200, 150), { way: "less", text: "25% a menos", than: "que março" });
  assert.deepEqual(words(200, 0), { way: "less", text: "100% a menos", than: "que março" });
  assert.deepEqual(words(0.1, 0.3), { way: "more", text: "200% a mais", than: "que março" });
  // The same value, and less than half a point away from it, either way.
  for (const after of [200, 200.99, 199.01]) assert.deepEqual(words(200, after), { way: "same", text: "igual a março", than: "" });
  // Half a point rounds up.
  assert.equal(words(200, 201)?.text, "1% a mais");
  assert.equal(words(300, 400)?.text, "33% a mais");
  assert.equal(words(300, 500)?.text, "67% a mais");
  // Nothing to compare with.
  assert.equal(words(0, 50), null);
  assert.equal(words(0, 0), null);
  // So small a base that the percentage passes 999%.
  assert.equal(words(10, 109.9)?.text, "999% a mais");
  assert.deepEqual(words(10, 110), { way: "more", text: "mais de 10 vezes", than: "março" });
  assert.equal(words(0.01, 5000)?.text, "mais de 10 vezes");
});

test("what a month is compared with: whole when it is over, day for day while it is under way", () => {
  const until = "2031-12-31";
  const of = (month: string, today: string, records = until) => comparisons(month, today, records).map((c) => [c.period.from, c.period.to, c.words, c.known]);
  assert.deepEqual(of("2031-05", "2031-08-20"), [
    ["2031-04-01", "2031-04-30", "abril", true],
    ["2030-05-01", "2030-05-31", "maio de 2030", true],
  ]);
  assert.deepEqual(of("2031-08", "2031-08-20"), [
    ["2031-07-01", "2031-07-20", "1 a 20 de julho", true],
    ["2030-08-01", "2030-08-20", "1 a 20 de agosto de 2030", true],
  ]);
  // January names the year of the month before it, and the first day is one day.
  assert.deepEqual(of("2031-01", "2031-01-01"), [
    ["2030-12-01", "2030-12-01", "1º de dezembro de 2030", true],
    ["2030-01-01", "2030-01-01", "1º de janeiro de 2030", true],
  ]);
  // A shorter month has fewer days.
  assert.deepEqual(of("2031-03", "2031-03-31")[0], ["2031-02-01", "2031-02-28", "1 a 28 de fevereiro", true]);
  // On its last day a month is still under way; the day after, it is over.
  assert.equal(of("2031-04", "2031-04-30")[0][2], "1 a 30 de março");
  assert.equal(of("2031-04", "2031-05-01")[0][2], "março");
  assert.deepEqual(of("2031-09", "2031-08-31"), []);
  // The records must be whole for the month itself.
  assert.deepEqual(of("2031-06", "2031-08-20", "2031-06-30").map((c) => c[3]), [true, true]);
  assert.deepEqual(of("2031-07", "2031-08-20", "2031-06-30").map((c) => c[3]), [false, false]);
  assert.deepEqual(of("2031-08", "2031-08-20", "2031-08-19").map((c) => c[3]), [false, false]);
});

test("why a figure is compared with nothing", () => {
  const [a, b] = [{ words: "abril", known: false }, { words: "maio de 2030", known: false }];
  assert.equal(uncomparedWords([a, b]), "Registros incompletos para comparar com abril e maio de 2030.");
  assert.equal(uncomparedWords([{ ...b, known: true }]), "Sem registros de maio de 2030 para comparar.");
  assert.equal(uncomparedWords([a, { ...b, known: true }]), "Registros incompletos para comparar com abril. Sem registros de maio de 2030 para comparar.");
  assert.equal(uncomparedWords([]), "");
});

test("the same days of other months, as the database gave them", () => {
  const days = (from: string, to: string, known = true) => ({ from, to, spent: 200, received: 90.5, known });
  const of = (month: string, last: ReturnType<typeof days>, year: ReturnType<typeof days>, until = "2031-12-31") => sameDays({ month: `${month}-01`, spent: 1, received: 2, last_month: last, last_year: year }, until);
  assert.deepEqual(of("2031-08", days("2031-07-01", "2031-07-20"), days("2030-08-01", "2030-08-20", false), "2031-07-31"), [
    { name: "julho", words: "1 a 20 de julho", upTo: "até 20 de julho", known: true, before: { expense: 200, income: 90.5 } },
    // Not whole, though the records go on after it: it is before the first of them.
    { name: "agosto de 2030", words: "1 a 20 de agosto de 2030", upTo: "até 20 de agosto de 2030", known: true, before: null },
  ]);
  // January names the year of the month before it; the first day is one day, and a shorter month ends sooner.
  assert.deepEqual(of("2031-01", days("2030-12-01", "2030-12-01"), days("2030-01-01", "2030-01-01")).map((o) => [o.words, o.upTo]), [["1º de dezembro de 2030", "até 1º de dezembro de 2030"], ["1º de janeiro de 2030", "até 1º de janeiro de 2030"]]);
  assert.equal(of("2031-03", days("2031-02-01", "2031-02-28"), days("2030-03-01", "2030-03-31"))[0].upTo, "até 28 de fevereiro");
  // The records end before that month does: it is not whole, though its days may all be there.
  const cut = of("2031-08", days("2031-07-01", "2031-07-20", false), days("2030-08-01", "2030-08-20", false), "2031-06-30");
  assert.deepEqual(cut.map((o) => [o.known, o.before]), [[false, null], [true, null]]);
  assert.equal(uncomparedWords(cut), "Registros incompletos para comparar com 1 a 20 de julho. Sem registros de 1 a 20 de agosto de 2030 para comparar.");
});

test("a comparison is one line, and opens the amount of the other month", () => {
  const said = (before: number, after: number, name = "novembro") => { const { text, than } = comparedWords(before, after, name) ?? { text: "", than: "" }; return `${text} ${than}`.trim(); };
  assert.equal(said(100, 88), "12% a menos que novembro");
  assert.equal(said(100, 108, "dezembro de 2030"), "8% a mais que dezembro de 2030");
  assert.equal(said(100, 100), "igual a novembro");
  assert.equal(said(1, 5000), "mais de 10 vezes novembro");
  const other = (words: string, upTo: string | null, before: number) => comparedWith({ words, upTo }, before).replaceAll("\u00a0", " ");
  assert.equal(other("1 a 26 de novembro", "até 26 de novembro", 20132.89), "Até 26 de novembro: R$ 20.132,89");
  assert.equal(other("novembro", null, 0.5), "Novembro: R$ 0,50");
  assert.equal(other("março de 2030", null, 1200), "Março de 2030: R$ 1.200,00");
  // The month under way when the days of the other could not be read by themselves.
  assert.equal(other("1º de novembro", null, 3), "1º de novembro: R$ 3,00");
});

test("until when the figures of the month under way count", () => {
  assert.equal(untilTodayWords("2031-08-20", true), "Totais e comparações até hoje, dia 20.");
  assert.equal(untilTodayWords("2031-08-01", true), "Totais e comparações até hoje, dia 1º.");
  assert.equal(untilTodayWords("2031-08-31", true), "Totais e comparações até hoje, dia 31.");
  assert.equal(untilTodayWords("2031-08-20", false), "Os totais contam só até hoje.");
  // On the last day all of the month is there.
  for (const last of ["2031-08-31", "2031-02-28", "2032-02-29"]) assert.equal(untilTodayWords(last, false), null);
  assert.equal(untilTodayWords("2032-02-28", false), "Os totais contam só até hoje.");
});

test("one reason for all: only when none is compared, and all for the same one", () => {
  const [none, other] = [{ why: "Sem registros de abril para comparar.", compared: false }, { why: "Sem registros de maio para comparar.", compared: false }];
  assert.equal(sharedWhy([none, { ...none }]), none.why);
  assert.equal(sharedWhy([none, other]), null);
  assert.equal(sharedWhy([none, { ...none, compared: true }]), null, "one of them is compared with another month");
  assert.equal(sharedWhy([{ ...none, compared: true }, { ...none, compared: true }]), null);
  assert.equal(sharedWhy([{ why: "", compared: true }, none]), null);
  assert.equal(sharedWhy([{ why: "", compared: false }, { why: "", compared: false }]), null);
  assert.equal(sharedWhy([]), null);
});
