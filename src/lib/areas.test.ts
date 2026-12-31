// The areas, their pages and the one in use, on invented addresses. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { areaOf, hasOwnHead, isInside, pagesOf } from "./areas.ts";

const at = (address: string) => {
  const url = new URL(address, "http://x");
  return [url.pathname, (name: string) => url.searchParams.get(name) ?? ""] as const;
};
const labels = (address: string) => pagesOf(...at(address)).map((p) => p.label);
const inUse = (address: string) => pagesOf(...at(address)).filter((p) => p.active).map((p) => p.label);

test("an address is of one area, and Hoje is only its own page", () => {
  const areas = ["/", "/financas", "/financas/novo", "/lar", "/nos?viagem=a", "/trabalho", "/trabalho/empresas", "/registros", "/lembretes", "/mais/arrumar", "/mais/subcategorias", "/mais", "/mais/calendario", "/mais/exportar", "/pendencias", "/novidades", "/financasx"];
  assert.deepEqual(areas.map((a) => areaOf(at(a)[0])?.label ?? null), ["Hoje", "Finanças", "Finanças", "Casa", "Nós", "Trabalho", "Trabalho", "Registros", "Lembretes", "Finanças", "Finanças", "Conta", "Conta", "Conta", null, null, null]);
});

test("the pages of an area, and none where it is a single page", () => {
  assert.deepEqual(labels("/financas"), ["Resumo", "Lançamentos", "Análise", "Compromissos"]);
  assert.deepEqual(labels("/lar"), ["Tarefas", "Compras", "Datas"]);
  assert.deepEqual(labels("/nos"), ["Viagens", "Cidades", "Lugares", "Retrospectiva"]);
  for (const address of ["/", "/trabalho", "/trabalho/empresas", "/registros", "/lembretes", "/mais", "/mais/calendario", "/pendencias"]) assert.deepEqual(labels(address), []);
});

test("one page is in use at most", () => {
  const cases: [string, string[]][] = [
    ["/financas?mes=2026-03", ["Resumo"]],
    ["/financas/lancamentos?q=pao", ["Lançamentos"]],
    ["/financas/analise", ["Análise"]],
    ["/financas/compromissos", ["Compromissos"]],
    ["/financas/novo", []],
    ["/financas/importar", []],
    ["/mais/arrumar", []],
    ["/lar", ["Tarefas"]],
    ["/lar?ver=outra", ["Tarefas"]],
    ["/lar?ver=compras", ["Compras"]],
    ["/lar?ver=datas", ["Datas"]],
    ["/nos", ["Viagens"]],
    ["/nos?ver=viagens&viagem=a&aba=custos", ["Viagens"]],
    ["/nos?ver=viagens&viagem=a&aba=custos&cidade=b", ["Viagens"]],
    ["/nos?ver=viagens&lista=paises", ["Viagens"]],
    ["/nos?ver=viagens&visao=custos", ["Viagens"]],
    ["/nos?ver=viagens&lista=cidades", ["Cidades"]],
    ["/nos?ver=viagens&lista=cidades&fotos=1", ["Cidades"]],
    ["/nos?ver=viagens&cidade=a", ["Cidades"]],
    ["/nos?ver=viagens&dica=a", ["Cidades"]],
    ["/nos?ver=viagens&dica=a&parada=b", ["Viagens"]],
    ["/nos?ver=lugares&lugar=a", ["Lugares"]],
    ["/nos?ver=retrospectiva&ano=2030", ["Retrospectiva"]],
  ];
  for (const [address, page] of cases) assert.deepEqual(inUse(address), page, address);
});

test("the pages of Finanças lead to how each was left, and Compromissos to the month of Resumo", () => {
  const hrefs = (address: string, left = {}) => pagesOf(...at(address), left).map((p) => p.href);
  assert.deepEqual(hrefs("/financas?mes=2026-03"), ["/financas?mes=2026-03", "/financas/lancamentos?mes=2026-03", "/financas/analise?mes=2026-03", "/financas/compromissos?mes=2026-03"]);
  assert.deepEqual(hrefs("/financas/analise", { resumo: "", lancamentos: "q=pao" }), ["/financas", "/financas/lancamentos?q=pao", "/financas/analise", "/financas/compromissos"]);
});

test("what is inside an area has it as the first step of its way", () => {
  const inside = ["/trabalho?id=a", "/trabalho?novo=1", "/trabalho/empresas", "/financas/compromissos", "/financas/novo", "/mais/arrumar", "/mais/exportar", "/nos?viagem=a", "/nos?ver=lugares&lugar=a", "/nos?ver=viagens&lista=paises", "/nos?ver=viagens&visao=custos&ordem=recente", "/nos?ver=viagens&lista=cidades&fotos=1", "/registros?id=a", "/registros?novo=1"];
  const not = ["/", "/trabalho", "/trabalho?empresa=a&visao=reunioes", "/financas", "/lar?ver=datas", "/nos", "/nos?ver=viagens&visao=feitas", "/nos?ver=viagens&lista=cidades", "/nos?ver=viagens&lista=cidades&fotos=0", "/nos?ver=viagens&lista=cidades&visao=custos", "/registros?q=pao", "/mais", "/pendencias"];
  assert.deepEqual(inside.filter((a) => !isInside(...at(a))), []);
  assert.deepEqual(not.filter((a) => isInside(...at(a))), []);
});

test("a trip, and a city opened from it, have a head of their own", () => {
  const own = (address: string) => hasOwnHead(at(address)[1]);
  assert.deepEqual(["/nos?viagem=a", "/nos?lista=paises", "/nos?cidade=a&parada=b", "/nos?dica=a&parada=b", "/nos?visao=custos"].map(own), [true, true, true, true, true]);
  assert.deepEqual(["/nos", "/nos?cidade=a", "/nos?parada=b", "/nos?ver=lugares&viagem=a", "/nos?visao=mapa", "/nos?ver=lugares&visao=custos", "/nos?cidade=a&visao=custos"].map(own), [false, false, false, false, false, false, false]);
});
