// What is kept of the photos of WhatsApp, on invented data. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_PHOTO_BYTES, oneMore, photoProblem, photosFor, pictureKind, withPhotos } from "./waiting.ts";

const JPEG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0));
const WEBP = [...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBP")];
const file = (head: number[], size = 100) => Uint8Array.from({ length: size }, (_, i) => head[i] ?? 0);

test("a file is known by its bytes", () => {
  assert.equal(pictureKind(file(JPEG)), "jpeg");
  assert.equal(pictureKind(file(PNG)), "png");
  assert.equal(pictureKind(file(WEBP)), "webp");
  for (const other of [ascii("GIF89a"), ascii("%PDF-1.7"), [...ascii("RIFF"), 0, 0, 0, 0, ...ascii("AVI ")], [0, 0, 0, 0x18, ...ascii("ftypheic")], []]) assert.equal(pictureKind(file(other)), null);
});
test("JPEG, PNG and WebP up to 5 MB are kept", () => {
  for (const head of [JPEG, PNG, WEBP]) assert.equal(photoProblem(file(head, MAX_PHOTO_BYTES), false), null);
  assert.match(photoProblem(file(JPEG, MAX_PHOTO_BYTES + 1), false) ?? "", /5 MB/);
});
test("what is not kept is said", () => {
  assert.match(photoProblem(file(ascii("GIF89a")), false) ?? "", /como foto, não como arquivo/);
  assert.match(photoProblem(file(JPEG), true) ?? "", /como foto, não como arquivo/);
  assert.match(photoProblem(new Uint8Array(), false) ?? "", /não chegou inteira/);
});
test("how many, in words", () => {
  assert.equal(withPhotos(1), "com 1 foto");
  assert.equal(withPhotos(5), "com 5 fotos");
  assert.equal(oneMore("Lugar Teste", 3), "Mais uma foto na visita ao Lugar Teste (3).");
});
test("a visit takes the photo of its message and those of the last ten minutes", () => {
  const now = 1e12;
  const waiting = [30, 11, 9, 0].map((minutes) => ({ name: `m${minutes}`, at: now - minutes * 60_000 }));
  assert.deepEqual(photosFor(waiting, "m30", now).map((w) => w.name), ["m30", "m9", "m0"]);
});
