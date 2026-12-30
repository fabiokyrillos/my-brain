// The three heads of the lists of the trips, on invented lines. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { ORDER_HEADS, type Order, isByDate, orderHead, putInOrder } from "./list-order.ts";

type Line = { id: string; on: string | null; name: string; value: number | null };
const line = (id: string, on: string | null, name: string, value: number | null = 0): Line => ({ id, on, name, value });
const ids = (lines: Line[], order: Order) => putInOrder(lines, order, (l) => l).map((l) => l.id).join("");

test("the first press, and the one after it", () => {
  const lines = [line("b", "2031-02-01", "Bolo", 30), line("a", "2031-03-01", "Água", 10), line("c", "2031-01-01", "Café", 20)];
  assert.deepEqual(ORDER_HEADS.map((h) => orderHead(h, "recente").next), ["antiga", "a-z", "maior"]);
  assert.deepEqual(ORDER_HEADS.map((h) => orderHead(h, "a-z").next), ["recente", "z-a", "maior"]);
  assert.deepEqual((["recente", "antiga", "a-z", "z-a", "maior", "menor"] as const).map((o) => ids(lines, o)), ["abc", "cba", "abc", "cba", "bca", "acb"]);
});

test("what a head says: the way of its values, and the whole of its name", () => {
  assert.deepEqual(orderHead("Valor", "maior"), { next: "menor", sort: "descending", name: "Valor, do maior para o menor; ordenar do menor para o maior" });
  assert.deepEqual(orderHead("Nome", "maior"), { next: "a-z", sort: undefined, name: "Nome; ordenar de A a Z" });
  assert.equal(orderHead("Nome", "a-z").sort, "ascending");
  assert.equal(orderHead("Data", "recente").sort, "descending");
  assert.deepEqual((["recente", "antiga", "a-z", "maior"] as const).map(isByDate), [true, true, false, false]);
});

test("on a tie the latest day first, and then the name, whichever way the head goes", () => {
  const lines = [line("a", "2031-01-01", "Pão", 5), line("b", "2031-01-02", "Pão", 5), line("d", "2031-01-02", "Queijo", 5), line("c", "2031-01-02", "Presunto", 5)];
  assert.equal(ids(lines, "maior"), "bcda");
  assert.equal(ids(lines, "menor"), "bcda");
  assert.equal(ids(lines, "antiga"), "abcd");
  assert.equal(ids(lines, "a-z"), "bacd");
  assert.equal(ids(lines, "z-a"), "dcba");
});

test("accents and capitals make no difference, and numbers go in their order", () => {
  const lines = [line("d", null, "Dia 10"), line("a", null, "almoço"), line("c", null, "Dia 2"), line("b", null, "Álbum"), line("e", null, "ÉPOCA"), line("f", null, " festa ")];
  assert.equal(ids(lines, "a-z"), "bacdef");
  assert.equal(ids(lines, "z-a"), "fedcab");
  assert.equal(ids([line("a", "2031-01-01", "CAFÉ"), line("b", "2031-01-03", "cafe"), line("c", "2031-01-02", "Café")], "a-z"), "bca");
});

test("what a line has not stands last both ways, by day among themselves", () => {
  const lines = [line("x", "2030-01-01", "X", null), line("a", null, "A", 10), line("y", "2031-01-01", "Y", null), line("b", "2029-01-01", "", 0)];
  assert.equal(ids(lines, "maior"), "abyx");
  assert.equal(ids(lines, "menor"), "bayx");
  assert.equal(ids(lines, "recente"), "yxba");
  assert.equal(ids(lines, "antiga"), "bxya");
  assert.equal(ids(lines, "a-z"), "axyb");
  assert.equal(ids(lines, "z-a"), "yxab");
});

test("a purchase in instalments goes by the whole of it, which is the amount of its line", () => {
  const lines = [line("one", "2031-01-01", "Hotel", 900), line("ten", "2031-01-02", "Passagens, 10x de 432", 4320), line("cent", "2031-01-03", "Balsa", 900.01)];
  assert.deepEqual(putInOrder(lines, "maior", (l) => l).map((l) => l.id), ["ten", "cent", "one"]);
});

test("the list that is given stays as it was, also with one line or none", () => {
  const lines = [line("b", "2031-01-01", "B", 1), line("a", "2031-01-02", "A", 2)];
  putInOrder(lines, "maior", (l) => l);
  assert.equal(lines[0].id, "b");
  assert.equal(ids([], "maior"), "");
  assert.equal(ids([lines[0]], "a-z"), "b");
});
