// The scene of a page while it is on its way. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { STAY, reach, rest, ring, sceneBetween, sceneOf } from "./scene-of.ts";
import { mainOf } from "./scenes.ts";

const said = (address: string) => {
  const s = sceneOf(address);
  return s && `${s.scene} ${s.name}${s.trip ? ` ${s.trip}` : ""}`;
};

test("each page with a head or a tab has its scene, whatever is chosen in it", () => {
  const pages: Record<string, string[]> = {
    "sun Hoje": ["/"],
    "wallet Resumo": ["/financas", "/financas?mes=2026-03", "/financas?mes=2026-03&visao=meses"],
    "machine Lançamentos": ["/financas/lancamentos", "/financas/lancamentos?q=pao&visao=grupos&pagina=2", "/financas?q=pao", "/financas/explorar"],
    "bars Análise": ["/financas/analise", "/financas/analise?ano=2026&com=2025", "/nos?ver=retrospectiva&parte=numeros"],
    "calendar Compromissos": ["/financas/compromissos", "/financas/compromissos?mes=2026-03", "/financas/futuro", "/financas?ver=parcelas"],
    "house Tarefas": ["/lar", "/lar?ver=tarefas&inativas=1", "/lar?ver=outra"],
    "bag Compras": ["/lar?ver=compras"],
    "cake Datas": ["/lar?ver=datas", "/lar?ver=datas&tipo=vencimentos"],
    "balloon Viagens": ["/nos", "/nos?ver=viagens", "/nos?ver=viagens&visao=feitas", "/nos?ver=viagens&visao=mapa&ordem=nome"],
    "skyline Cidades": ["/nos?ver=viagens&lista=cidades", "/nos?ver=viagens&lista=cidades&q=rio"],
    "cloche Lugares": ["/nos?ver=lugares", "/nos?ver=lugares&lista=mapa"],
    "jar Retrospectiva": ["/nos?ver=retrospectiva", "/nos?ver=retrospectiva&ano=2025"],
    "suitcase Resumo a": ["/nos?ver=viagens&viagem=a", "/nos?viagem=a&aba=geral", "/nos?viagem=a&aba=outra"],
    "suitcase Roteiro a": ["/nos?ver=viagens&viagem=a&aba=roteiro"],
    "suitcase Checklist a": ["/nos?ver=viagens&viagem=a&aba=checklist"],
    "suitcase Custos a": ["/nos?ver=viagens&viagem=a&aba=custos", "/nos?ver=viagens&viagem=a&aba=custos&cidade=b", "/nos?ver=viagens&viagem=a&aba=custos&subcategoria=Voos"],
    "laptop Trabalho": ["/trabalho", "/trabalho?empresa=a&visao=reunioes&pessoa=b"],
    "notebook Registros": ["/registros", "/registros?q=pao&ate=2026-01-01"],
    "bell Lembretes": ["/lembretes"],
  };
  for (const [scene, addresses] of Object.entries(pages)) for (const address of addresses) assert.equal(said(address), scene, address);
});

test("one thing that is opened, a form, Conta and what is of no area have none", () => {
  const none = ["/trabalho?id=a", "/trabalho?novo=1", "/trabalho/empresas", "/financas/novo", "/financas/novo?copia=a", "/financas/importar", "/mais", "/mais/arrumar", "/mais/subcategorias", "/mais/calendario", "/mais/exportar", "/pendencias", "/novidades", "/login", "/registros?id=a", "/registros?novo=1"];
  const inUs = ["viagem=a&aba=fotos", "lista=paises", "lista=paises&mapa=brasil", "visao=custos", "lista=cidades&fotos=1", "cidade=a", "cidade=a&parada=b", "dica=a", "dica=a&parada=b"].map((asks) => `/nos?ver=viagens&${asks}`);
  for (const address of [...none, ...inUs, "/nos?ver=lugares&lugar=a"]) assert.equal(sceneOf(address), null, address);
});

test("the four areas of the bar of a phone", () => {
  assert.deepEqual(["/", "/financas/lancamentos", "/mais/arrumar", "/lar", "/nos"].map(mainOf), ["/", "/financas", "/financas", "/lar", "/nos"]);
  for (const path of ["/trabalho", "/registros", "/lembretes", "/mais", "/mais/exportar", "/pendencias", "/novidades", "/login"]) assert.equal(mainOf(path), null, path);
});

const TABS = [
  ["/financas?mes=2026-03", "/financas/lancamentos?q=pao", "/financas/analise", "/financas/compromissos"],
  ["/lar", "/lar?ver=compras", "/lar?ver=datas"],
  ["/nos", "/nos?ver=viagens&lista=cidades", "/nos?ver=lugares", "/nos?ver=retrospectiva"],
  ["/nos?viagem=a", "/nos?viagem=a&aba=roteiro", "/nos?viagem=a&aba=checklist", "/nos?viagem=a&aba=custos"],
  ["/"],
  ["/trabalho"],
  ["/registros"],
  ["/lembretes"],
];

test("a move has the scene of where it leads: from a tab to another, from an area to another", () => {
  for (const from of TABS) for (const a of from) for (const to of TABS) for (const b of to) {
    // A trip is opened by its photo from anywhere but itself, and "Viagens" is where it is.
    const none = a === b || (to === TABS[3] && from !== to) || (from === TABS[3] && b === "/nos");
    assert.deepEqual(sceneBetween(a, b), none ? null : sceneOf(b), `${a} ${b}`);
  }
});

test("what is not the change of a tab or of an area has none", () => {
  const none = [
    ["/trabalho", "/trabalho?empresa=a"],
    ["/trabalho?id=a", "/trabalho"],
    ["/financas?mes=2026-03", "/financas?mes=2026-02"],
    ["/financas/lancamentos", "/financas/lancamentos?q=pao"],
    ["/lar?ver=datas", "/lar?ver=datas&tipo=vencimentos"],
    ["/nos?ver=lugares", "/nos?ver=lugares&lista=mapa"],
    ["/nos?viagem=a&aba=custos", "/nos?viagem=a&aba=custos&cidade=b"],
    ["/nos?viagem=a&aba=custos", "/nos?viagem=b&aba=roteiro"],
    ["/nos?viagem=a", "/nos?viagem=a&aba=fotos"],
    ["/nos?viagem=a&aba=fotos", "/nos?viagem=a"],
    ["/nos?ver=viagens&lista=cidades", "/nos?ver=viagens&cidade=a"],
    ["/nos?ver=viagens&cidade=a", "/nos?ver=viagens&lista=cidades"],
    ["/nos?ver=viagens&visao=custos", "/nos?ver=viagens"],
    ["/registros?id=a", "/registros"],
    ["/financas/novo", "/financas/lancamentos"],
    ["/mais/arrumar", "/financas"],
    ["/mais", "/lar"],
    ["/pendencias", "/"],
    ["/login", "/"],
    ["/login", "/registros"],
  ];
  for (const [from, to] of none) assert.equal(sceneBetween(from, to), null, `${from} ${to}`);
});

test("the ways that are not between two tabs", () => {
  const ways: [string, string, string][] = [
    ["/mais", "/trabalho", "laptop"],
    ["/mais", "/registros", "notebook"],
    ["/pendencias", "/lembretes", "bell"],
    ["/registros?id=a", "/lar?ver=compras", "bag"],
    ["/financas/novo", "/lar", "house"],
    ["/nos?viagem=a&aba=custos", "/nos?ver=viagens&lista=cidades", "skyline"],
    ["/nos?ver=viagens&cidade=a&parada=b", "/nos?ver=lugares", "cloche"],
    ["/nos?ver=viagens&lista=paises", "/financas/analise", "bars"],
  ];
  for (const [from, to, scene] of ways) assert.equal(sceneBetween(from, to)?.scene, scene, `${from} ${to}`);
});

test("a page waits only for what is left of the time of a scene", () => {
  assert.equal(rest(1000, 1010), STAY - 10);
  assert.equal(rest(1000, 1000 + STAY), 0);
  assert.equal(rest(1000, 9000), 0);
});

test("the hole of any size has as many points, and the largest takes in every corner", () => {
  const points = (r: number) => ring(100, 300, r).split(",").length;
  assert.equal(points(78), points(900));
  const r = reach(100, 300, 390, 800);
  for (const [x, y] of [[0, 0], [390, 0], [0, 800], [390, 800]]) assert.ok(Math.hypot(x - 100, y - 300) < r);
});
