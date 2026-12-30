// The album of a trip: its squares and its words. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { albumProblem, howMany, overAlbum, roomWords, squaresOf } from "./album.ts";

const drawn = (photos: number, on: "phone" | "desk") => squaresOf(photos).map((s) => s[on]).filter((s) => s !== null).map((s) => (s === "photo" ? "·" : `+${s.more}`)).join(" ");

test("six squares on a phone, eight on a computer, and the last one says how many are not in sight", () => {
  assert.deepEqual([0, 1, 6, 7, 14, 30].map((n) => drawn(n, "phone")), ["", "·", "· · · · · ·", "· · · · · +2", "· · · · · +9", "· · · · · +25"]);
  assert.deepEqual([1, 7, 8, 9, 30].map((n) => drawn(n, "desk")), ["·", "· · · · · · ·", "· · · · · · · ·", "· · · · · · · +2", "· · · · · · · +23"]);
});

test("the room that is left, and how many there are", () => {
  assert.deepEqual([26, 29, 30, 31].map(roomWords), ["Cabem mais 4.", "Cabe mais 1.", "São 30, o máximo de uma viagem.", "São 30, o máximo de uma viagem."]);
  assert.equal(howMany(14), "14 de 30");
});

test("what did not go is said by how many", () => {
  assert.equal(albumProblem("failed", 1), "1 foto não foi enviada. Adicione de novo aqui.");
  assert.equal(albumProblem("failed", 3), "3 fotos não foram enviadas. Adicione de novo aqui.");
  assert.equal(albumProblem("lost", 1), "Fiquei sem resposta de 1 foto. Confira a conexão e veja aqui se ela chegou antes de enviar de novo.");
  assert.equal(albumProblem("lost", 2), "Fiquei sem resposta de 2 fotos. Confira a conexão e veja aqui quais chegaram antes de enviar de novo.");
  assert.equal(albumProblem("full", 2), overAlbum(2));
  assert.equal(overAlbum(1), "São no máximo 30 fotos por viagem: 1 ficou de fora.");
});
