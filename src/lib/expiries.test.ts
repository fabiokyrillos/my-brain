// The words of what expires, what the form saves of it and the day that the conversation reads, on invented rows. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { type Expiry, cardWords, detailWords, expiryIn, purchaseWords, rowWords, saidDay, savedWords, stateTitle, stateWords, warnOptions, warningWords } from "./expiries.ts";

type Told = Pick<Expiry, "state" | "days_left" | "expires_on">;
const expired = (days_left: number, expires_on = "2031-05-08"): Told => ({ state: "expired", days_left, expires_on });
const soon = (days_left: number, expires_on = "2031-05-22"): Told => ({ state: "soon", days_left, expires_on });
const later = (days_left: number, expires_on = "2032-08-01"): Told => ({ state: "later", days_left, expires_on });
const form = (fields: Record<string, string>) => ({ get: (name: string) => fields[name] ?? null });

test("the state in words, by each number of days and each state", () => {
  assert.deepEqual([-400, -9, -2, -1].map((n) => stateWords(expired(n))), ["venceu há 400 dias", "venceu há 9 dias", "venceu há 2 dias", "venceu ontem"]);
  assert.deepEqual([0, 1, 2, 28, 365].map((n) => stateWords(soon(n))), ["vence hoje", "vence amanhã", "vence em 2 dias", "vence em 28 dias", "vence em 365 dias"]);
  // Outside its warning, however near: only the day.
  assert.deepEqual([1, 40, 900].map((n) => stateWords(later(n))), Array(3).fill("vence em 1 de agosto de 2032"));
  assert.equal(stateTitle(soon(1)), "Vence amanhã");
  assert.equal(stateTitle(expired(-1)), "Venceu ontem");
  assert.equal(stateTitle(later(40)), "Vence em 1 de agosto de 2032");
});

test("a row: how far and the day, with the year when it is more than a year away", () => {
  assert.equal(rowWords(expired(-9)), "venceu há 9 dias · 8 de maio");
  assert.equal(rowWords(soon(0)), "vence hoje · 22 de maio");
  assert.equal(rowWords(expired(-366, "2030-05-16")), "venceu há 366 dias · 16 de maio de 2030");
  assert.equal(rowWords(expired(-365, "2030-05-17")), "venceu há 365 dias · 17 de maio");
  assert.equal(rowWords(later(445)), "vence em 1 de agosto de 2032");
});

test("a card says only the day, by its state", () => {
  assert.equal(cardWords(expired(-9)), "venceu em 8 mai 2031");
  assert.equal(cardWords(soon(8)), "vence em 22 mai 2031");
  assert.equal(cardWords(later(445)), "vence em 1 ago 2032");
});

test("under the title: whose, how many files, and the purchase", () => {
  const of = (more: Partial<Expiry> = {}) => detailWords({ visibility: "household", files: 0, purchased_on: null, ...more }, "2031-05-17");
  assert.equal(of(), "Nosso");
  assert.equal(of({ visibility: "private", files: 1 }), "Só meu · 1 arquivo");
  assert.equal(of({ files: 4, purchased_on: "2031-02-09" }), "Nosso · 4 arquivos · compra de 9 de fevereiro");
  assert.equal(of({ purchased_on: "2029-02-09" }), "Nosso · compra de 9 de fevereiro de 2029");
  assert.equal(purchaseWords({ id: "x", description: "Geladeira", occurred_on: "2031-02-09" }, "2031-05-17"), "Geladeira · 9 de fevereiro");
  assert.equal(purchaseWords({ id: "x", description: "Geladeira", occurred_on: "2030-02-09" }, "2031-05-17"), "Geladeira · 9 de fevereiro de 2030");
});

test("the warning, and what is said of one just saved", () => {
  assert.deepEqual([0, 1, 7, 365].map(warningWords), ["aviso no dia", "aviso 1 dia antes", "aviso 7 dias antes", "aviso 365 dias antes"]);
  assert.equal(savedWords({ ...later(445), warn_days: 60 }), "vence em 1 de agosto de 2032, aviso 60 dias antes");
  assert.equal(savedWords({ ...soon(8), warn_days: 15 }), "vence em 22 de maio de 2031, aviso 15 dias antes, que já começou");
  assert.equal(savedWords({ ...expired(-9), warn_days: 15 }), "venceu em 8 de maio de 2031");
});

test("“Avisar”: its options, in order, and one more for a record that holds another number", () => {
  assert.deepEqual(Object.entries(warnOptions(30)), [["0", "No dia"], ["7", "7 dias antes"], ["15", "15 dias antes"], ["30", "30 dias antes"], ["60", "60 dias antes"], ["90", "90 dias antes"]]);
  assert.deepEqual(Object.keys(warnOptions(20)), ["0", "7", "15", "20", "30", "60", "90"]);
  assert.equal(warnOptions(20)["20"], "20 dias antes");
  assert.equal(warnOptions(1)["1"], "1 dia antes");
  // Each saves its own number.
  for (const n of Object.keys(warnOptions(20))) assert.deepEqual(expiryIn(form({ expires_on: "", warn_days: n })), { expires_on: null, warn_days: Number(n) });
});

test("what the form writes, by the fields it has", () => {
  assert.deepEqual(expiryIn(form({ expires_on: "2020-02-29", warn_days: "0" })), { expires_on: "2020-02-29", warn_days: 0 });
  assert.deepEqual(expiryIn(form({ expires_on: "2031-08-01" })), { expires_on: "2031-08-01" });
  assert.deepEqual(expiryIn(form({ expires_on: "" })), { expires_on: null });
  assert.deepEqual(expiryIn(form({ warn_days: "15" })), { warn_days: 15 });
  assert.deepEqual(expiryIn(form({})), {});
  for (const warn_days of ["366", "-1", "7.5", "sete", ""]) assert.deepEqual(expiryIn(form({ warn_days })), {});
  for (const expires_on of ["2031-02-29", "2031-13-01", "1/8/2031", "0031-08-01"]) assert.equal(expiryIn(form({ expires_on, warn_days: "7" })), null);
});

test("the day that was said: a month alone is its last day, and no year is the next one to come", () => {
  const today = "2031-05-17";
  const read = (said: string) => saidDay(said, today);
  assert.equal(read("2033-08-09"), "2033-08-09");
  assert.equal(read("2029-08-09"), "2029-08-09");
  assert.equal(read("2032-02"), "2032-02-29");
  assert.equal(read("2030-04"), "2030-04-30");
  assert.equal(read("08"), "2031-08-31");
  assert.equal(read("05"), "2031-05-31");
  assert.equal(read("02"), "2032-02-29");
  assert.equal(saidDay("05", "2031-05-31"), "2031-05-31");
  assert.equal(read("05-17"), "2031-05-17");
  assert.equal(read("05-16"), "2032-05-16");
  assert.equal(read("12-31"), "2031-12-31");
  assert.equal(read("02-29"), "2032-02-29");
  assert.equal(saidDay("02-29", "2096-03-01"), "2104-02-29");
  for (const said of ["", "2031", "13", "00", "02-30", "2031-02-29", "2031-13", "logo", "8 de maio"]) assert.equal(read(said), null, said);
});
