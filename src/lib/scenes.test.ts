// The scene of an area while its page is on its way. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { STAY, reach, rest, ring, sceneBetween, sceneOf } from "./scenes.ts";

test("only the four areas have a scene", () => {
  assert.deepEqual(["/", "/financas/lancamentos", "/mais/arrumar", "/lar", "/nos"].map(sceneOf), ["/", "/financas", "/financas", "/lar", "/nos"]);
  for (const path of ["/registros", "/lembretes", "/mais", "/mais/exportar", "/pendencias", "/novidades", "/login"]) assert.equal(sceneOf(path), null, path);
});

test("a move has one from one of the four to another, and no other move has", () => {
  assert.equal(sceneBetween("/", "/nos"), "/nos");
  assert.equal(sceneBetween("/financas/compromissos", "/"), "/");
  for (const [from, to] of [["/financas", "/financas/lancamentos"], ["/lar", "/lar"], ["/registros", "/lar"], ["/lar", "/lembretes"], ["/login", "/"]]) assert.equal(sceneBetween(from, to), null, `${from} ${to}`);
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
