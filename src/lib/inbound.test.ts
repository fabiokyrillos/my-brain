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

/** What a message says of a file. */
const fileOf = (...args: Parameters<typeof upsert>) => {
  const inbound = upsert(...args);
  assert.equal(inbound.kind, "message");
  return inbound.kind === "message" ? { text: inbound.text, photo: inbound.photo, file: inbound.file } : null;
};
const PDF = "application/pdf";
const document = { mimetype: PDF, title: "teste.pdf", fileName: "teste.pdf" };
const pdf = { base64: "AAAA", name: "teste.pdf", type: PDF };

test("a PDF, with and without a caption, as Evolution wraps it", () => {
  assert.deepEqual(fileOf({ documentMessage: document, base64: "AAAA" }), { text: null, photo: null, file: pdf });
  const captioned = { documentWithCaptionMessage: { message: { documentMessage: { ...document, caption: "Um papel de teste" } } }, base64: "AAAA" };
  const expected = { text: "Um papel de teste", photo: null, file: pdf };
  assert.deepEqual(fileOf(captioned), expected);
  // With disappearing messages, one wrapper is inside the other; and the base64 may come beside the message.
  assert.deepEqual(fileOf({ ephemeralMessage: { message: captioned } }), expected);
  assert.deepEqual(fileOf({ documentWithCaptionMessage: captioned.documentWithCaptionMessage }, { base64: "AAAA" }), expected);
});
test("the name of a file: its title when it has no other, none at all, and one repeated as the caption", () => {
  assert.equal(fileOf({ documentMessage: { mimetype: PDF, title: "teste" }, base64: "AAAA" })?.file?.name, "teste");
  assert.deepEqual(fileOf({ documentMessage: { mimetype: PDF } }), { text: null, photo: null, file: { base64: null, name: null, type: PDF } });
  assert.equal(fileOf({ documentMessage: { ...document, caption: "teste.pdf" }, base64: "AAAA" })?.text, null);
});
test("any other file is told apart, with and without a caption", () => {
  const sheet = { mimetype: "text/csv", fileName: "teste.csv" };
  const file = { base64: "AAAA", name: "teste.csv", type: "text/csv" };
  assert.deepEqual(fileOf({ documentMessage: sheet, base64: "AAAA" }), { text: null, photo: null, file });
  assert.deepEqual(fileOf({ documentMessage: { ...sheet, caption: "uma planilha" }, base64: "AAAA" }), { text: "uma planilha", photo: null, file });
  assert.deepEqual(fileOf({ videoMessage: { mimetype: "video/mp4", caption: "um vídeo" }, base64: "AAAA" }), { text: null, photo: null, file: { base64: "AAAA", name: null, type: "video/mp4" } });
});
test("a photo is no file, and a picture sent as a file is both", () => {
  assert.equal(fileOf({ imageMessage: { mimetype: "image/jpeg" }, base64: "AAAA" })?.file, null);
  assert.deepEqual(fileOf({ documentMessage: { mimetype: "image/png", fileName: "teste.png" }, base64: "AAAA" }), { text: null, photo: { base64: "AAAA", document: true }, file: { base64: "AAAA", name: "teste.png", type: "image/png" } });
});
test("a file that answers a message quotes it", () => {
  const inbound = upsert({ documentMessage: { ...document, contextInfo: { quotedMessage: { conversation: "Qual papel?" } } }, base64: "AAAA" });
  assert.equal(inbound.kind === "message" && inbound.quoted, "Qual papel?");
});
test("what announces an album, and the second copy of a photo, get no answer", () => {
  assert.equal(upsert({ albumMessage: { expectedImageCount: 5 } }).kind, "ignore");
  assert.equal(upsert({ associatedChildMessage: { message: { imageMessage: {} } }, base64: "AAAA" }).kind, "ignore");
});
test("text and voice notes are read as before", () => {
  assert.deepEqual(read({ conversation: "oi" }), { text: "oi", photo: null, audio: null });
  assert.deepEqual(read({ audioMessage: { mimetype: "audio/ogg", seconds: 3 }, base64: "BBBB" }), { text: null, photo: null, audio: { base64: "BBBB", mimetype: "audio/ogg", seconds: 3 } });
});
