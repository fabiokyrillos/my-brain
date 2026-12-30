import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { isInside } from "./areas.ts";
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

const COSTS = "/nos?ver=viagens&visao=custos";
test("what every trip cost is a screen of its own, and the way back of it leads to Viagens", () => {
  assert.notEqual(screenOf(COSTS), screenOf("/nos"));
  assert.equal(screenOf(`${COSTS}&ordem=recente`), screenOf(COSTS));
  for (const place of ["feitas", "mapa"]) assert.equal(screenOf(`/nos?ver=viagens&visao=${place}`), "/nos");
  for (const before of ["/", "/lar"]) {
    assert.deepEqual(back(before, "/nos", COSTS), { address: "/nos", direct: true });
    assert.deepEqual(back(before, "/nos", COSTS, "/nos?ver=viagens&viagem=1&aba=custos"), { address: COSTS, direct: true });
    assert.deepEqual(back(before, "/nos", COSTS, "/nos?ver=viagens&viagem=1&aba=custos", `<${COSTS}`), { address: "/nos", direct: true });
  }
  assert.equal(back(COSTS), null);
});

/** Every pair of one of each list. */
const mixed = (lists: string[][]) => lists.reduce<string[][]>((all, list) => all.flatMap((some) => list.map((one) => [...some, one])), [[]]);
const inside = (address: string) => {
  const url = new URL(address, "http://x");
  return isInside(url.pathname, (name) => url.searchParams.get(name) ?? "");
};

test("a page with a way back of its own is never the same screen as one that has none", () => {
  // What `areas.ts` asks of an address, read from it, so that a page that is made there later is looked at here too.
  const source = readFileSync(new URL("./areas.ts", import.meta.url), "utf8");
  const asked = new Map<string, Set<string>>();
  const add = (name: string, value: string) => asked.set(name, (asked.get(name) ?? new Set([""])).add(value));
  for (const [, name, value] of source.matchAll(/asks\("(\w+)"\)(?: [!=]== "(\w+)")?/g)) add(name, value ?? "a");
  for (const [, names] of source.matchAll(/\[((?:"\w+"(?:, )?)+)\]\.some\(\(name\) => asks\(name\)\)/g)) for (const [, name] of names.matchAll(/"(\w+)"/g)) add(name, "a");
  for (const name of ["ver", "lista", "visao", "viagem", "cidade", "dica", "lugar", "fotos", "id", "novo"]) assert.ok(asked.has(name), name);
  for (const part of ["feitas", "mapa"]) add("visao", part);
  const all = mixed([...asked].map(([name, values]) => [...values].map((value) => (value ? `${name}=${value}` : ""))));
  assert.ok(all.length > 1000);
  for (const path of ["/nos", "/registros"]) {
    const screens = new Map<string, [string, boolean]>();
    for (const some of all) {
      const address = `${path}?${some.filter(Boolean).join("&")}`;
      const [screen, is] = [screenOf(address), inside(address)];
      const seen = screens.get(screen);
      if (seen) assert.equal(is, seen[1], `${address} and ${seen[0]} are one screen, ${screen}`);
      else screens.set(screen, [address, is]);
    }
  }
});

test("the pages with a way back of their own are screens apart", () => {
  const pages = [COSTS, "/nos?ver=viagens&lista=paises", "/nos?ver=viagens&lista=cidades&fotos=1", "/nos?ver=viagens&viagem=a", "/nos?ver=viagens&viagem=a&aba=fotos", "/nos?ver=viagens&cidade=a", "/nos?ver=viagens&dica=a", "/nos?ver=lugares&lugar=a", "/registros?id=a", "/registros?novo=1",
    "/financas/compromissos", "/financas/novo", "/financas/importar", "/mais/arrumar", "/mais/subcategorias", "/mais/calendario", "/mais/exportar"];
  assert.deepEqual(pages.filter((a) => !inside(a)), []);
  const tabs = ["/nos", "/nos?ver=viagens&lista=cidades", "/nos?ver=lugares", "/nos?ver=retrospectiva", "/registros", "/financas", "/mais", "/pendencias", "/novidades", "/lembretes"];
  assert.equal(new Set([...pages, ...tabs].map(screenOf)).size, pages.length + tabs.length);
});
