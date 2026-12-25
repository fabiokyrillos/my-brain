// The words of "Sai da conta", on invented rows; every figure is one that the answer has. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { type Account, accountFoot, accountParts, accountTitle, accountWords, missingWords } from "./account.ts";

const none = { total: 0, items: 0 };
const nothing = { cards: [], other_cards: none, card_recurring: none, direct_later: none, direct_recurring: none, total: 0 };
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
    return accountParts(one({ state, forecast: { cards: [{ bank: "Banco Azul", ...part }], other_cards: part, card_recurring: part, direct_later: part, direct_recurring: part, total: 50 * items } }));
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
