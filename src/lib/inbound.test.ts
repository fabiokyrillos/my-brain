// What Evolution sends for a photo, read without the database. Invented payloads. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseInbound } from "./inbound.ts";

const JID = "5500900000000@s.whatsapp.net";
const upsert = (message: Record<string, unknown>, data: Record<string, unknown> = {}) =>
  parseInbound({ event: "messages.upsert", data: { key: { id: "ID1", remoteJid: JID, fromMe: false }, message, ...data } });
const read = (...args: Parameters<typeof upsert>) => {
  const inbound = upsert(...args);
  assert.equal(inbound.kind, "message");
  return inbound.kind === "message" ? { text: inbound.text, photo: inbound.photo, audio: inbound.audio } : null;
};
const photo = { base64: "AAAA", document: false };

test("a photo with a caption: the caption is the text", () => {
  assert.deepEqual(read({ imageMessage: { mimetype: "image/jpeg", caption: "Lugar Teste, nota 4" }, base64: "AAAA" }), { text: "Lugar Teste, nota 4", photo, audio: null });
});
test("a photo without a caption has no text", () => {
  assert.deepEqual(read({ imageMessage: { mimetype: "image/jpeg", caption: " " }, base64: "AAAA" }), { text: null, photo, audio: null });
});
test("the base64 beside the message, and none at all", () => {
  assert.deepEqual(read({ imageMessage: {} }, { base64: "AAAA" })?.photo, photo);
  assert.deepEqual(read({ imageMessage: {} })?.photo, { base64: null, document: false });
});
test("a photo in a conversation with disappearing messages, with the base64 outside or inside the wrapper", () => {
  const imageMessage = { mimetype: "image/jpeg", caption: "Lugar Teste" };
  const expected = { text: "Lugar Teste", photo, audio: null };
  assert.deepEqual(read({ ephemeralMessage: { message: { imageMessage } }, base64: "AAAA" }), expected);
  assert.deepEqual(read({ ephemeralMessage: { message: { imageMessage, base64: "AAAA" } } }), expected);
});
test("a picture sent as a file is told apart, with a caption too", () => {
  const documentMessage = { mimetype: "image/jpeg", caption: "Lugar Teste" };
  const sent = { base64: "AAAA", document: true };
  assert.deepEqual(read({ documentMessage: { mimetype: "image/png" }, base64: "AAAA" }), { text: null, photo: sent, audio: null });
  assert.deepEqual(read({ documentWithCaptionMessage: { message: { documentMessage } }, base64: "AAAA" }), { text: "Lugar Teste", photo: sent, audio: null });
});
test("another file is no photo", () => {
  assert.deepEqual(read({ documentMessage: { mimetype: "text/csv", caption: "fatura" }, base64: "AAAA" }), { text: null, photo: null, audio: null });
});
test("what announces an album, and the second copy of a photo, get no answer", () => {
  assert.equal(upsert({ albumMessage: { expectedImageCount: 5 } }).kind, "ignore");
  assert.equal(upsert({ associatedChildMessage: { message: { imageMessage: {} } }, base64: "AAAA" }).kind, "ignore");
});
test("text and voice notes are read as before", () => {
  assert.deepEqual(read({ conversation: "oi" }), { text: "oi", photo: null, audio: null });
  assert.deepEqual(read({ audioMessage: { mimetype: "audio/ogg", seconds: 3 }, base64: "BBBB" }), { text: null, photo: null, audio: { base64: "BBBB", mimetype: "audio/ogg", seconds: 3 } });
});
