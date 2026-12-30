// How one page becomes another. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { hasPhotoHead, moveOf, sameAddress } from "./moves.ts";

test("into a thing its page comes up", () => {
  for (const [from, to] of [
    ["/nos", "/nos?ver=viagens&viagem=1"],
    ["/", "/nos?ver=viagens&viagem=1"],
    ["/nos?ver=viagens&lista=cidades", "/nos?ver=viagens&cidade=1"],
    ["/nos?ver=lugares", "/nos?ver=lugares&lugar=1"],
    ["/nos?ver=viagens&cidade=1", "/nos?ver=viagens&dica=1"],
    ["/nos?ver=viagens&viagem=1", "/nos?ver=viagens&cidade=1&parada=2"],
    ["/nos?ver=viagens&viagem=1", "/nos?ver=viagens&viagem=1&aba=fotos"],
    ["/financas", "/financas/compromissos"],
    ["/mais", "/mais/exportar"],
    ["/registros", "/registros?id=1"],
  ]) assert.equal(moveOf(from, to), "up", `${from} ${to}`);
});

test("another area or tab, or the way back by a link, only fades", () => {
  for (const [from, to] of [
    ["/", "/financas"],
    ["/financas", "/financas/lancamentos?mes=2031-05"],
    ["/lar", "/lar?ver=compras"],
    ["/nos?ver=viagens&viagem=1", "/nos?ver=viagens&viagem=1&aba=custos"],
    ["/nos?ver=viagens&viagem=1", "/nos"],
    ["/nos?ver=viagens&dica=1", "/nos?ver=viagens&cidade=1"],
    ["/nos?ver=viagens&viagem=1&aba=fotos", "/nos?ver=viagens&viagem=1"],
    ["/financas/compromissos", "/financas"],
  ]) assert.equal(moveOf(from, to), "fade", `${from} ${to}`);
});

test("a filter, a month, an order, the same page, a record beside its list and the way in move nothing", () => {
  for (const [from, to] of [
    ["/financas?mes=2031-05", "/financas?mes=2031-04"],
    ["/financas/lancamentos", "/financas/lancamentos?categoria=1&visao=meses"],
    ["/nos?ver=viagens&viagem=1", "/nos?ver=viagens&viagem=1"],
    ["/nos?lista=cidades&fotos=1&cidade=1", "/nos?lista=cidades&fotos=1&cidade=2"],
    ["/login", "/"],
  ]) assert.equal(moveOf(from, to), null, `${from} ${to}`);
  assert.equal(moveOf("/registros", "/registros?id=1", true), null);
  assert.equal(moveOf("/registros?id=1", "/", true), "fade");
});

test("which pages open with a photo, and one address written in two ways", () => {
  assert.deepEqual(["/nos?ver=viagens&viagem=1", "/nos?dica=1&parada=2", "/nos?viagem=1&aba=custos", "/nos", "/registros?id=1"].map(hasPhotoHead), [true, true, false, false, false]);
  assert.ok(sameAddress("/nos?a=1&b=c%20d", "/nos?a=1&b=c+d"));
  assert.ok(!sameAddress("/nos?a=1", "/nos?a=2"));
});
