import assert from "node:assert/strict";
import { test } from "node:test";
import { type Step, arrive, screenOf, wayBack } from "./trail.ts";

/** The trail after each address, "<" before one that was reached by going back. */
const after = (...addresses: string[]) => addresses.reduce<Step[]>((trail, a) => arrive(trail, a.replace("<", ""), a.startsWith("<")), []);
const back = (...addresses: string[]) => wayBack(after(...addresses));

test("a tab, a filter and a page of a list are the same screen", () => {
  assert.equal(screenOf("/nos?ver=viagens&viagem=1&aba=custos"), "/nos?viagem=1");
  assert.equal(screenOf("/nos?ver=viagens&viagem=1&aba=custos&cidade=2"), "/nos?viagem=1");
  assert.equal(screenOf("/nos"), screenOf("/nos?ver=viagens&visao=feitas"));
  assert.equal(screenOf("/lar?ver=tarefas"), "/lar");
  assert.equal(screenOf("/registros?q=dente&ate=2026-01-01"), "/registros");
  assert.notEqual(screenOf("/nos?cidade=1"), screenOf("/nos?cidade=2"));
  assert.notEqual(screenOf("/lar?ver=compras"), screenOf("/lar?ver=datas"));
});

test("all the photos of a trip are a screen of their own, which goes back to the trip", () => {
  assert.deepEqual(back("/nos", "/nos?viagem=1", "/nos?viagem=1&aba=fotos"), { address: "/nos?viagem=1", direct: true });
  assert.deepEqual(back("/nos", "/nos?viagem=1", "/nos?viagem=1&aba=fotos", "</nos?viagem=1"), { address: "/nos", direct: true });
  assert.equal(screenOf("/nos?cidade=1&parada=2&aba=fotos"), "/nos?cidade=1");
});

test("the way back leads to where the person came from, as it was left", () => {
  assert.deepEqual(back("/", "/registros?id=a"), { address: "/", direct: true });
  assert.deepEqual(back("/registros", "/registros?q=dente", "/registros?id=a&q=dente"), { address: "/registros?q=dente", direct: true });
});

test("what is chosen in a screen does not become a step", () => {
  assert.deepEqual(back("/nos", "/nos?viagem=1", "/nos?viagem=1&aba=roteiro", "/nos?viagem=1&aba=custos"), { address: "/nos", direct: false });
});

test("with nothing kept there is no answer", () => {
  assert.equal(back("/registros?id=a"), null);
  assert.equal(wayBack([]), null);
});

test("two screens never send the person from one to the other", () => {
  assert.deepEqual(back("/", "/nos?cidade=1", "/nos?dica=2", "/nos?cidade=1"), { address: "/", direct: false });
  assert.deepEqual(back("/", "/nos?cidade=1", "/nos?dica=2", "</nos?cidade=1"), { address: "/", direct: true });
});

test("a task that ended is not gone back to", () => {
  assert.deepEqual(back("/", "/registros", "/registros?novo=1", "/registros?id=a"), { address: "/registros", direct: false });
  assert.deepEqual(back("/financas", "/financas/novo"), { address: "/financas", direct: true });
  assert.deepEqual(back("/", "/financas/importar", "/mais"), { address: "/", direct: false });
});

test("it does not grow without end", () => {
  const long = after(...Array.from({ length: 100 }, (_, i) => `/registros?id=${i}`));
  assert.equal(long.length, 30);
  assert.equal(wayBack(long)?.address, "/registros?id=98");
});
