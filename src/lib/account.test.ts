// The words of "Sai da conta", on invented rows; every figure is one that the answer has. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { uncut } from "./finance.ts";
import { type Account, type Verdict, OUT_PARTS, accountFoot, accountGiven, accountHero, accountLink, accountParts, accountTitle, accountWords, comingWords, invoiceRows, missingWords, moneyLine, monthOut, usualLevel, usualWords, verdictHero } from "./account.ts";

const none = { total: 0, items: 0 };
const nothing = { cards: [], other_cards: none, card_recurring: none, direct_later: none, direct_recurring: none, cards_total: 0, total: 0 };
const one = (more: Partial<Account> = {}): Account => ({
  month: "2030-05-01",
  today: "2030-08-14",
  state: "past",
  invoices: [],
  invoices_total: 0,
  invoices_without_total: 0,
  direct: [],
  direct_total: 0,
  income_total: 0,
  income_items: 0,
  out_total: 0,
  left: 0,
  missing: [],
  forecast: null,
  total: 0,
  ...more,
});
const invoice = (more: Partial<Account["invoices"][number]> = {}) => ({ id: "i1", bank: "Banco Azul", cards: ["0007"], due_on: "2030-05-09", closed_on: "2030-05-01", total: 412.3, ...more });
/** With plain spaces, where the words keep "R$" and its number in one line. */
const plain = (text: string) => text.replaceAll("\u00a0", " ");

test("the heading: by state, with the year when it is not this one", () => {
  assert.equal(accountTitle("past", "2030-05", "2030-08-14"), "Sai da conta em maio");
  assert.equal(accountTitle("current", "2030-08", "2030-08-14"), "Sai da conta em agosto");
  assert.equal(accountTitle("past", "2029-05", "2030-08-14"), "Sai da conta em maio de 2029");
  assert.equal(accountTitle("ahead", "2030-09", "2030-08-14"), "Previsto para sair em setembro");
  assert.equal(accountTitle("ahead", "2031-01", "2030-08-14"), "Previsto para sair em janeiro de 2031");
});

test("the sentence under the figure", () => {
  const made = "O que é pago neste mês: as faturas que vencem nele e o que foi pago sem cartão.";
  const current = (total: number) => one({ state: "current", out_total: 1310.4, total: 1310.4 + total, forecast: { ...nothing, total } });
  assert.equal(plain(accountWords(current(205))), "R$ 1.310,40 já certos e R$ 205,00 previstos.");
  assert.ok(!accountWords(current(205)).includes("R$ "));
  assert.equal(accountWords(current(0)), made);
  assert.equal(accountWords(one({ invoices: [invoice()] })), made);
  assert.equal(accountWords(one({ missing: [{ bank: "Banco Azul", have: 0, usual: 1 }] })), made);
  assert.equal(accountWords(one()), "Nenhuma fatura com vencimento neste mês foi importada. Aqui está só o que foi pago sem cartão.");
  assert.equal(
    accountWords(one({ state: "ahead", left: null, forecast: { ...nothing, total: 5 } })),
    "Só o que já se sabe: o que está lançado e os custos de todo mês. As compras do dia a dia que ainda não foram lançadas não entram.",
  );
});

test("the statements that are missing", () => {
  const end = ". O total está menor do que o que saiu de verdade.";
  assert.equal(missingWords([]), null);
  assert.equal(missingWords([{ bank: "Banco Azul", have: 0, usual: 1 }]), `Falta fatura neste mês: Banco Azul${end}`);
  assert.equal(missingWords([{ bank: "Banco Azul", have: 0, usual: 3 }, { bank: "Banco Verde", have: 1, usual: 2 }]), `Falta fatura neste mês: Banco Azul, Banco Verde (1 de 2)${end}`);
});

test("a statement: its bank and cards, whether its day has passed, and its total", () => {
  const row = (more: Parameters<typeof invoice>[0], today = "2030-08-14") => accountParts(one({ today, invoices: [invoice(more)] }))[0].rows[0];
  assert.deepEqual(row({}), { key: "i1", name: "Banco Azul · final 0007", under: "venceu dia 9", total: 412.3 });
  assert.equal(row({ cards: [] }).name, "Banco Azul");
  assert.equal(row({ cards: ["0007", "3141"] }).name, "Banco Azul · finais 0007 e 3141");
  assert.equal(row({ cards: ["0007", "3141", "9265"] }).name, "Banco Azul · finais 0007, 3141 e 9265");
  assert.equal(row({}, "2030-05-10").under, "venceu dia 9");
  assert.equal(row({}, "2030-05-09").under, "vence dia 9");
  assert.equal(row({}, "2030-05-08").under, "vence dia 9");
  assert.deepEqual(row({ total: null }), { key: "i1", name: "Banco Azul · final 0007", under: "venceu dia 9", total: null, words: "sem o total da fatura" });
});

test("what is certain, each part only when it has something", () => {
  assert.deepEqual(accountParts(one()), []);
  const direct: Account["direct"] = [{ method: "boleto_debit", total: 90, items: 1 }, { method: "pix", total: 31.5, items: 2 }];
  const [paid, ...rest] = accountParts(one({ direct }));
  assert.equal(rest.length, 0);
  assert.equal(paid.title, "Pago sem cartão");
  assert.deepEqual(paid.rows.map((r) => [r.name, r.under, r.total, r.method]), [["Boleto/Débito", "1 lançamento", 90, "boleto_debit"], ["PIX", "2 lançamentos", 31.5, "pix"]]);
  assert.equal(accountParts(one({ state: "current", direct }))[0].title, "Pago sem cartão, até hoje");
  const [with0, with1] = [0, 1].map((invoices_without_total) => accountParts(one({ invoices: [invoice()], invoices_without_total }))[0]);
  assert.deepEqual([with0.title, with0.note, with1.note], ["Faturas que vencem no mês", undefined, "Fatura sem total não entra na soma."]);
});

test("the forecast: one part in the current month, up to three in one to come, and only the lines that have something", () => {
  const of = (state: Account["state"], items: number) => {
    const part = { total: 10 * items, items };
    return accountParts(one({ state, forecast: { cards: [{ bank: "Banco Azul", ...part }], other_cards: part, card_recurring: part, direct_later: part, direct_recurring: part, cards_total: 30 * items, total: 50 * items } }));
  };
  const said = (parts: ReturnType<typeof of>) => parts.map((p) => [p.title, ...p.rows.map((r) => `${r.name}: ${r.under}`)]);
  assert.deepEqual(said(of("current", 1)), [
    [
      "Ainda previsto",
      "Banco Azul: 1 compra ou parcela já lançada",
      "Outras compras no cartão: 1 do mês anterior, sem fatura conhecida",
      "Custos de todo mês no cartão: 1 pela média",
      "Custos de todo mês fora do cartão: 1 ainda sem lançamento, pela média",
      "Já lançado sem cartão para depois de hoje: 1 lançamento",
    ],
  ]);
  assert.deepEqual(said(of("ahead", 3)), [
    ["Nos cartões, pelo que já está lançado", "Banco Azul: 3 compras e parcelas já lançadas", "Outras compras no cartão: 3 do mês anterior, sem fatura conhecida"],
    ["Custos de todo mês, pela média", "Custos de todo mês no cartão: 3 pela média", "Custos de todo mês fora do cartão: 3 ainda sem lançamento, pela média"],
    ["Já lançado sem cartão", "Já lançado sem cartão para depois de hoje: 3 lançamentos"],
  ]);
  const [now] = of("current", 1);
  assert.deepEqual([now.marked, now.forecast, now.note], [true, true, "A previsão de um banco sai quando a fatura dele é importada."]);
  assert.ok(of("ahead", 1).every((p) => !p.marked && !p.note && p.forecast));
  assert.deepEqual(of("current", 0), []);
  const later = accountParts(one({ state: "ahead", forecast: { ...nothing, direct_later: { total: 8, items: 1 }, total: 8 } }));
  assert.deepEqual(later.map((p) => p.title), ["Já lançado sem cartão"]);
  // Two that cancel each other: a forecast of zero is none.
  assert.deepEqual(accountParts(one({ state: "ahead", forecast: { ...nothing, direct_later: { total: 0, items: 2 } } })), []);
});

test("the foot: what came in and what is left, by state", () => {
  const labels = (more: Partial<Account>) => {
    const foot = accountFoot(one(more));
    return foot && [foot.income.label, foot.left.label];
  };
  assert.deepEqual(accountFoot(one({ income_total: 700, left: -12.5 })), { income: { label: "Entrou no mês", value: 700 }, left: { label: "Sobra na conta", value: -12.5 } });
  assert.deepEqual(labels({ state: "current", forecast: { ...nothing, total: 3 } }), ["Entrou até hoje", "Sobra do que já é certo"]);
  assert.deepEqual(labels({ state: "current", forecast: nothing }), ["Entrou até hoje", "Sobra na conta"]);
  assert.equal(labels({ state: "ahead", left: null, forecast: nothing }), null);
});

test("what Resumo opens with: what is left, with what came in and what leaves, by state", () => {
  const said = (more: Partial<Account>, month: string) => {
    const { label, value, words } = accountHero(one(more), month);
    return [label, value, plain(words)];
  };
  const sums = { income_total: 700, out_total: 412.3, left: 287.7 };
  assert.deepEqual(said({ ...sums, invoices: [invoice()] }, "2030-05"), ["Sobra na conta em maio", 287.7, "Entraram R$ 700,00 e saem R$ 412,30."]);
  assert.equal(said({ ...sums, invoices: [invoice()] }, "2029-05")[0], "Sobra na conta em maio de 2029");
  assert.equal(said(sums, "2030-05")[2], "Entraram R$ 700,00 e saem R$ 412,30. Nenhuma fatura com vencimento neste mês foi importada. Aqui está só o que foi pago sem cartão.");
  const current = { ...sums, state: "current" as const };
  assert.deepEqual(said({ ...current, forecast: nothing }, "2030-08"), ["Sobra na conta em agosto", 287.7, "Entraram R$ 700,00 até hoje e saem R$ 412,30."]);
  assert.deepEqual(said({ ...current, forecast: { ...nothing, total: 205 } }, "2030-08"), ["Sobra do que já é certo em agosto", 287.7, "Entraram R$ 700,00 até hoje e saem R$ 412,30. R$ 412,30 já certos e R$ 205,00 previstos."]);
  // Under zero the word says it, and the figure has no sign.
  assert.deepEqual(said({ ...current, left: -12.5, forecast: { ...nothing, total: 205 } }, "2030-08").slice(0, 2), ["Falta na conta em agosto", 12.5]);
  assert.equal(said({ left: 0 }, "2030-05")[0], "Sobra na conta em maio");
  const ahead = one({ state: "ahead", left: null, forecast: { ...nothing, total: 5 }, total: 5 });
  assert.deepEqual(accountHero(ahead, "2030-09"), { label: "Previsto para sair em setembro", value: 5, words: accountWords(ahead) });
  assert.ok(!accountHero(one(sums), "2030-05").words.includes("R$ "));
  assert.deepEqual([accountLink("2030-05", "2030-08-14"), accountLink("2031-01", "2030-08-14")], ["Ver a conta de maio", "Ver a conta de janeiro de 2031"]);
});

test("the statements at the side: the same lines, and which are still to be paid", () => {
  const a = one({ today: "2030-05-09", invoices: [invoice({ id: "i0", due_on: "2030-05-08" }), invoice(), invoice({ id: "i2", due_on: "2030-05-20", total: null })] });
  assert.deepEqual(invoiceRows(a).map((r) => [r.under, r.coming]), [["venceu dia 8", false], ["vence dia 9", true], ["vence dia 20", true]]);
  assert.deepEqual(invoiceRows(a), accountParts(a)[0].rows.map((row, i) => ({ ...row, coming: i > 0 })));
});

test("what the assistant is given of the invoices: one figure foreseen for a month that is not over, beside what came", () => {
  // A total that is not the sum of the parts: what is given is the figure of the answer, never one made here.
  const forecast: Account["forecast"] = { cards: [{ bank: "Banco Azul", total: 300.1, items: 3 }, { bank: "Banco Verde", total: 41, items: 1 }], other_cards: { total: 7, items: 1 }, card_recurring: { total: 9.5, items: 2 }, direct_later: { total: 60, items: 1 }, direct_recurring: { total: 80, items: 1 }, cards_total: 1234.56, total: 5000.01 };
  const said = (a: Account, month: string) => {
    const { invoices_total, invoices_foreseen, foreseen } = accountGiven(a, month);
    return [invoices_total.amount_text, invoices_foreseen?.amount_text, foreseen?.amount_text].map((x) => x && plain(x));
  };

  const ahead = one({ state: "ahead", left: null, forecast, total: 5000.01 });
  assert.deepEqual(said(ahead, "2030-09"), ["R$ 0,00", "R$ 1.234,56", "R$ 5.000,01"]);
  assert.deepEqual(accountGiven(ahead, "2030-09").invoices_foreseen, { amount: 1234.56, amount_text: "R$ 1.234,56" });
  assert.ok(accountGiven(ahead, "2030-09").notes?.some((n) => n.includes("foreseen, not certain")));
  // What it is made of is still there, one by one.
  assert.deepEqual(accountGiven(ahead, "2030-09").parts.flatMap((p) => p.rows.map((r) => r.name)).slice(0, 4), ["Banco Azul", "Banco Verde", "Outras compras no cartão", "Custos de todo mês no cartão"]);

  const current = { state: "current" as const, forecast, month: "2030-08-01" };
  assert.deepEqual(said(one(current), "2030-08"), ["R$ 0,00", "R$ 1.234,56", "R$ 5.000,01"]);
  const some = one({ ...current, invoices: [invoice({ due_on: "2030-08-09" })], invoices_total: 412.3, out_total: 412.3, total: 5412.31 });
  assert.deepEqual(said(some, "2030-08"), ["R$ 412,30", "R$ 1.234,56", "R$ 5.000,01"]);
  // No figure of the two together: 412.30 and 1,234.56.
  assert.ok(!JSON.stringify(accountGiven(some, "2030-08")).includes("1646.86") && !JSON.stringify(accountGiven(some, "2030-08")).includes("1.646,86"));
  assert.deepEqual(said(one({ ...current, forecast: nothing, invoices: [invoice()], invoices_total: 412.3 }), "2030-08"), ["R$ 412,30", "R$ 0,00", "R$ 0,00"]);

  const past = accountGiven(one({ invoices: [invoice()], invoices_total: 412.3, out_total: 412.3, total: 412.3 }), "2030-05");
  assert.equal(plain(past.invoices_total.amount_text), "R$ 412,30");
  assert.ok(!("invoices_foreseen" in past) && !("foreseen" in past) && !JSON.stringify(past).includes("null"));
  assert.ok(past.parts.every((p) => !p.forecast));
});

test("what the assistant is given of a month: its words, and what was not said", () => {
  const past = accountGiven(one({ missing: [{ bank: "Banco Azul", have: 0, usual: 1 }], invoices: [invoice({ total: null })], invoices_without_total: 1, income_total: 700, left: 700 }), "2030-05");
  assert.deepEqual([past.month, past.title, past.left?.said], ["maio de 2030", "Sai da conta em maio", "Sobra na conta"]);
  assert.equal(past.parts[0].rows[0].amount_text, "sem o total da fatura");
  assert.deepEqual(past.notes?.map((n) => n.split(":")[0]), ["Say this too, in one short line", "An invoice with no total is in no sum"]);
  const ahead = accountGiven(one({ state: "ahead", left: null, forecast: nothing }), "2030-09");
  assert.ok(!("certain" in ahead) && !("left" in ahead) && !("came_in" in ahead) && !("notes" in ahead));
});

/** An answer of `month_verdict` for the current month: 1,000.00 came in, 850.10 is still to come, 300.05 left, 99.90 is due and 50.15 is foreseen. */
const judged = (more: Partial<Verdict> = {}): Verdict => ({
  month: "2030-08-01",
  today: "2030-08-14",
  state: "current",
  income_in: 1000,
  income_later: 0,
  income_usual: 1850.1,
  usual_months: ["2030-02", "2030-03", "2030-04", "2030-05", "2030-06", "2030-07"],
  income_to_come: 850.1,
  income_expected: 1850.1,
  out_paid: 300.05,
  out_due: 99.9,
  out_foreseen: 50.15,
  out_expected: 450.1,
  left_certain: 600.05,
  left: 1400,
  verdict: "folgado",
  verdict_why: null,
  ...more,
});
const now = one({ state: "current", forecast: nothing, invoices: [invoice()] });
/** Nothing more is expected, in or out. */
const settled = { income_to_come: 0, income_expected: 1000, out_due: 0, out_foreseen: 0, out_paid: 1000, out_expected: 1000, left_certain: 0, left: 0, verdict: "justo" as const };
const past = (more: Partial<Verdict> = {}) => judged({ ...settled, month: "2030-05-01", state: "past", ...more });

test("the hero's label: what is expected only while something is, and lacking only under zero", () => {
  const label = (more: Partial<Verdict>, month = "2030-08") => verdictHero(now, judged(more), month).label;
  assert.equal(label({}), "Deve sobrar na conta em agosto");
  assert.equal(label({ left: -0.01 }), "Deve faltar na conta em agosto");
  assert.equal(label(settled), "Sobra na conta em agosto");
  assert.equal(label({ ...settled, left: -0.01 }), "Falta na conta em agosto");
  for (const one of ["income_to_come", "out_due", "out_foreseen"] as const) assert.equal(label({ ...settled, [one]: 0.01 }), "Deve sobrar na conta em agosto");
  assert.equal(verdictHero(one(), past(), "2030-05").label, "Sobrou na conta em maio");
  assert.equal(verdictHero(one(), past({ left: -0.01 }), "2029-05").label, "Faltou na conta em maio de 2029");
});

test("the hero's figure: the amount of the database, without its sign when the label says that it lacks", () => {
  const value = (v: Verdict, month = "2030-08") => verdictHero(now, v, month).value;
  assert.deepEqual([value(judged({ left: -20.5 })), value(judged({ ...settled, left: -0.01 })), value(past({ left: -498.15 }), "2030-05")], [20.5, 0.01, 498.15]);
  assert.deepEqual([value(judged({ left: 20.5 })), value(judged(settled))], [20.5, 0]);
  // What a month to come is foreseen to take out is no lack.
  assert.equal(value(judged({ state: "ahead", month: "2030-09-01", left: -80, out_expected: 80, left_certain: null, verdict: null }), "2030-09"), 80);
});

test("the hero's tag: the verdict of the answer, bad only when negative, and none without one", () => {
  const tag = (verdict: Verdict["verdict"]) => verdictHero(now, judged({ verdict }), "2030-08").tag;
  assert.deepEqual([tag("folgado"), tag("justo"), tag("negativo"), tag(null)], [{ text: "Mês folgado", bad: false }, { text: "Mês justo", bad: false }, { text: "Mês negativo", bad: true }, undefined]);
});

test("the line of money of Hoje: the label and the figure of the hero, and one state", () => {
  const line = (more: Partial<Verdict>, a: Account = now) => moneyLine(a, judged(more), "2030-08");
  assert.deepEqual({ ...line({}), amount: plain(line({}).amount) }, { label: "Deve sobrar na conta em agosto", short: "Deve sobrar", amount: "R$ 1.400,00", state: { text: "Mês folgado", look: "good" } });
  assert.deepEqual(line({ verdict: "justo" }).state, { text: "Mês justo", look: "plain" });
  assert.deepEqual({ ...line({ verdict: "negativo", left: -20.5 }), amount: plain(line({ left: -20.5 }).amount) }, { label: "Deve faltar na conta em agosto", short: "Deve faltar", amount: "R$ 20,50", state: { text: "Mês negativo", look: "bad" } });
  assert.deepEqual(line({ verdict: null, verdict_why: "no_usual", income_usual: null }).state, { text: "Renda ainda sem previsão", look: "plain" });
  assert.equal(line({ verdict: null, verdict_why: "nothing_out" }).state, null);
  // As in "Resumo", a statement that is missing takes the place of the verdict.
  assert.deepEqual(line({}, { ...now, missing: [{ bank: "Banco Azul", have: 0, usual: 1 }] }).state, { text: "parcial", look: "warning" });
  const settledNow = { income_to_come: 0, out_due: 0, out_foreseen: 0 };
  assert.deepEqual([line(settledNow).short, line({ ...settledNow, left: -1 }).short], ["Sobra no mês", "Falta no mês"]);
  // Without the verdict, what "Resumo" opens with then.
  const { label, value } = accountHero(now, "2030-08");
  assert.deepEqual([moneyLine(now, null, "2030-08").label, moneyLine(now, null, "2030-08").state], [label, null]);
  assert.equal(plain(moneyLine(now, null, "2030-08").amount), plain(uncut(value)));
});

test("the hero's sentence, in each state", () => {
  const words = (more: Partial<Verdict>) => plain(verdictHero(now, judged(more), "2030-08").words);
  assert.equal(words({}), "Entraram R$ 1.000,00 até hoje e ainda devem entrar R$ 850,10. Saem R$ 450,10 no mês.");
  assert.equal(words(settled), "Entraram R$ 1.000,00 até hoje. Saem R$ 1.000,00 no mês.");
  assert.equal(words({ ...settled, income_usual: null }), "Entraram R$ 1.000,00 até hoje. Saem R$ 1.000,00 no mês. Ainda não há meses completos para prever a renda.");
  const over = (a: Account) => plain(verdictHero(a, past({ out_expected: 412.3 }), "2030-05").words);
  assert.equal(over(one({ invoices: [invoice()] })), "Entraram R$ 1.000,00 e saíram R$ 412,30.");
  // No statement in a month that is over is still said, as before.
  assert.equal(over(one()), `Entraram R$ 1.000,00 e saíram R$ 412,30. ${accountWords(one())}`);
});

test("the hero of a month to come: what is foreseen to leave, and what a usual income would leave", () => {
  const a = one({ state: "ahead", left: null, forecast: { ...nothing, total: 450.1 }, total: 450.1 });
  const hero = (more: Partial<Verdict> = {}) => verdictHero(a, judged({ month: "2030-09-01", state: "ahead", verdict: null, verdict_why: "ahead", left_certain: null, ...more }), "2030-09");
  const { usual, ...rest } = hero();
  assert.deepEqual(rest, accountHero(a, "2030-09"));
  assert.equal(plain(usual!), "Com a renda de costume, sobrariam R$ 1.400,00 antes das compras do dia a dia.");
  assert.equal(plain(hero({ left: -20.5 }).usual!), "Com a renda de costume, faltariam R$ 20,50 antes das compras do dia a dia.");
  assert.deepEqual(hero({ income_usual: null, left: -450.1 }), accountHero(a, "2030-09"));
});

test("the parts under the bar: only those above zero, and what is left or lacks", () => {
  const parts = (more: Partial<Verdict>) => verdictHero(now, judged(more), "2030-08").parts!.map((p) => `${p.name} ${p.value} ${p.look}`);
  assert.deepEqual(parts({}), ["Já saiu 300.05 paid", "Ainda vence 99.9 due", "Previsto 50.15 foreseen", "Sobra 1400 left"]);
  assert.deepEqual(parts({ out_due: 0, out_foreseen: -3, left: -20.5 }), ["Já saiu 300.05 paid", "Falta 20.5 paid-past"]);
  assert.deepEqual(parts({ ...settled, out_paid: 0 }), []);
});

test("what is already certain: said only of the month under way, and only when it is another figure", () => {
  const certain = (more: Partial<Verdict>) => verdictHero(now, judged(more), "2030-08").certain;
  assert.equal(plain(certain({})!), "Pelo que já é certo: sobra R$ 600,05");
  assert.equal(plain(certain({ left_certain: -12 })!), "Pelo que já é certo: falta R$ 12,00");
  assert.equal(certain({ left_certain: 1400 }), undefined);
  assert.equal(verdictHero(one(), past({ left_certain: 5 }), "2030-05").certain, undefined);
});

test("the usual income, with the months it is made of", () => {
  assert.equal(plain(usualWords(judged())!), "Renda de costume: a mediana de fevereiro a julho de 2030, R$ 1.850,10");
  assert.equal(usualWords(judged({ income_usual: null, usual_months: ["2030-07"] })), null);
});

test("what the assistant is given with the verdict: the figures of the answer, in the words of the page", () => {
  const given = accountGiven(now, "2030-08", judged());
  const { left, left_certain, income_to_come, income_usual, out_paid, out_due, out_foreseen, verdict } = given;
  assert.deepEqual([left?.said, left?.amount, plain(left!.amount_text)], ["Deve sobrar na conta", 1400, "R$ 1.400,00"]);
  assert.deepEqual([left_certain?.said, left_certain?.amount], ["Pelo que já é certo, sobra", 600.05]);
  assert.deepEqual([income_to_come?.amount, income_usual?.amount, out_paid?.amount, out_due?.amount, out_foreseen?.amount, verdict], [850.1, 1850.1, 300.05, 99.9, 50.15, "Mês folgado"]);
  const lacks = accountGiven(now, "2030-08", judged({ left: -20.5, verdict: "negativo" }));
  assert.deepEqual([lacks.left?.said, lacks.left?.amount, plain(lacks.left!.amount_text), lacks.verdict], ["Deve faltar na conta", -20.5, "R$ 20,50", "Mês negativo"]);
});

test("what the assistant is given when there is no usual income, no verdict, or no answer at all", () => {
  const a = one({ state: "ahead", left: null, forecast: nothing });
  const ahead = { month: "2030-09-01", state: "ahead" as const, verdict: null, left_certain: null };
  const none = accountGiven(a, "2030-09", judged({ ...ahead, income_usual: null, left: -450.1 }));
  assert.ok(!("left" in none) && !("left_certain" in none) && !("income_usual" in none) && !("verdict" in none));
  assert.ok(none.notes?.some((n) => n.includes("Ainda não há meses completos para prever a renda.")) && !JSON.stringify(none).includes("null"));
  assert.equal(accountGiven(a, "2030-09", judged(ahead)).left?.said, "Com a renda de costume, sobrariam, antes das compras do dia a dia");
  assert.deepEqual(accountGiven(now, "2030-08", null), accountGiven(now, "2030-08"));
  assert.deepEqual(accountGiven(now, "2030-08", null, ["Uma frase."]).attention, ["Uma frase."]);
  assert.deepEqual(accountGiven(now, "2030-08", null, []).attention, [], "nothing asks for attention");
  assert.ok(!("attention" in accountGiven(now, "2030-08")), "it could not be read");
});

test("a month to come with more income launched than usual speaks of what is launched, on the page and to the assistant", () => {
  const a = one({ state: "ahead", left: null, forecast: { ...nothing, total: 450.1 }, total: 450.1 });
  const ahead = (more: Partial<Verdict>) => judged({ month: "2030-09-01", state: "ahead", verdict: null, verdict_why: "ahead", left_certain: null, ...more });
  const usual = (more: Partial<Verdict>) => { const said = verdictHero(a, ahead(more), "2030-09").usual; return said && plain(said); };
  const more = { income_usual: 1850.1, income_later: 2500, income_to_come: 2500 };
  assert.equal(usual({ ...more, left: 2049.9 }), "Com a renda já lançada, sobrariam R$ 2.049,90 antes das compras do dia a dia.");
  assert.equal(usual({ ...more, left: -0.01 }), "Com a renda já lançada, faltariam R$ 0,01 antes das compras do dia a dia.");
  assert.equal(accountGiven(a, "2030-09", ahead({ ...more, left: 2049.9 })).left?.said, "Com a renda já lançada, sobrariam, antes das compras do dia a dia");
  assert.equal(accountGiven(a, "2030-09", ahead({ ...more, left: -5 })).left?.said, "Com a renda já lançada, faltariam, antes das compras do dia a dia");
  // Less than a usual month is launched, or exactly one: it is the usual one that counts.
  assert.match(usual({ income_usual: 1850.1, income_later: 1000, income_to_come: 1850.1 })!, /^Com a renda de costume/);
  assert.match(usual({ income_usual: 1850.1, income_later: 1850.1, income_to_come: 1850.1 })!, /^Com a renda de costume/);
  // No usual month: what is launched, and nothing when nothing is.
  assert.match(usual({ income_usual: null, income_later: 700, income_to_come: 700 })!, /^Com a renda já lançada/);
  assert.equal(usual({ income_usual: null, income_later: 0, income_to_come: 0 }), undefined);
});

test("no tag for a month from which nothing is known to leave", () => {
  assert.equal(verdictHero(now, judged({ out_paid: 0, out_due: 0, out_foreseen: 0, out_expected: 0, left: 1850.1, verdict: null, verdict_why: "nothing_out" }), "2030-08").tag, undefined);
});

test("a month of the chart: the figures of the answer, untouched, and what a screen reader is told", () => {
  const { said, ...of } = monthOut(judged(), "2030-07");
  assert.deepEqual(of, { month: "2030-08", name: "agosto de 2030", open: "Abrir agosto", whole: 450.1, values: [300.05, 99.9, 50.15], ahead: false, foreseen: true });
  assert.equal(OUT_PARTS.length, of.values.length);
  assert.equal(plain(said), "Agosto de 2030: R$ 450,10, já saiu R$ 300,05, ainda vence R$ 99,90, previsto R$ 50,15");
  assert.equal(plain(monthOut(judged({ out_due: 0, out_foreseen: 0, out_expected: 300.05 }), "2030-08").said), "Agosto de 2030: R$ 300,05, já saiu R$ 300,05, o mês do Resumo");
  assert.equal(monthOut(judged({ out_foreseen: 0 })).foreseen, false);
  // A refund that is foreseen is a forecast too, and no part above zero.
  const back = monthOut(judged({ out_due: 0, out_foreseen: -40, out_expected: 260.05 }));
  assert.deepEqual([back.foreseen, plain(back.said)], [true, "Agosto de 2030: R$ 260,05, já saiu R$ 300,05"]);
});

test("the line of the usual income, and the sentence of the months to come", () => {
  const level = usualLevel([judged(), judged()])!;
  assert.deepEqual([level.value, level.name, plain(level.said)], [1850.1, "entra no costume", "A linha é o que entra no costume: R$ 1.850,10"]);
  assert.deepEqual([usualLevel([judged({ income_usual: null })]), usualLevel([])], [null, null]);
  assert.equal(usualLevel([judged({ income_usual: 0 })])?.value, 0);
  assert.equal(comingWords([judged(), judged({ state: "ahead" })]), "Dos meses que vêm, só o que já se sabe.");
  assert.equal(comingWords([judged(), judged({ state: "past" })]), null);
});
