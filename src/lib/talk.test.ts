// When a conversation is still open, its title, its times, and the bold of an answer. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { boldForWhatsapp, boldParts, firstLine, openCookie, readOpenCookie, saysWhen, stillOpen, titleOf, waitingWords, withoutBold } from "./talk.ts";

const MINUTE = 60_000;

test("a conversation is still open 29 minutes after its last message, and not after 31", () => {
  assert.equal(stillOpen(0), true);
  assert.equal(stillOpen(29 * MINUTE), true);
  assert.equal(stillOpen(31 * MINUTE), false);
});

test("the device keeps which one is open for as long, and nothing else", () => {
  const id = "0b9f2c1e-1111-4222-8333-444455556666";
  assert.deepEqual(readOpenCookie(openCookie(id, 0), 29 * MINUTE), { id, at: 0 });
  assert.deepEqual(readOpenCookie(openCookie(null, 0), 29 * MINUTE), { id: null, at: 0 });
  assert.equal(readOpenCookie(openCookie(id, 0), 31 * MINUTE), null);
  for (const no of [undefined, "", "nova", `${id}`, "x.1", `${id}.y`]) assert.equal(readOpenCookie(no, 0), null);
});

test("the title is the first message in one line, with a capital letter", () => {
  assert.equal(titleOf("  gastei 10\n\nno   café "), "Gastei 10 no café");
  assert.equal(titleOf("água acabou"), "Água acabou");
  assert.equal(titleOf("10 reais no café"), "10 reais no café");
  assert.equal(titleOf(""), "");
  const exact = `${"A".repeat(24)} ${"b".repeat(23)}`;
  assert.equal(titleOf(exact), exact);
});

test("an emoji first stays, and the first word after it has the capital letter", () => {
  assert.equal(titleOf("🎉 fomos ao parque"), "🎉 Fomos ao parque");
  assert.equal(titleOf("🎉🎉"), "🎉🎉");
  assert.equal(titleOf("“quem” veio?"), "“Quem” veio?");
});

test("a long one is cut at the end of a word, with no comma before the dots", () => {
  assert.equal(titleOf("palavra ".repeat(20)), "Palavra palavra palavra palavra palavra palavra…");
  assert.equal(titleOf(`${"a".repeat(30)}, ${"b".repeat(40)}`), `A${"a".repeat(29)}…`);
  assert.equal(titleOf(`${"A".repeat(48)} b`), `${"A".repeat(48)}…`);
});

test("one long word is cut inside it, and a face is never cut in two", () => {
  assert.equal(titleOf("x".repeat(200)), `X${"x".repeat(47)}…`);
  assert.equal(titleOf(`oi ${"x".repeat(200)}`), `Oi ${"x".repeat(45)}…`);
  assert.equal(titleOf("😀".repeat(61)), `${"😀".repeat(48)}…`);
});

test("a title that was stored cut, or is shown twice, stays as it is", () => {
  assert.equal(titleOf("uma frase curta…"), "Uma frase curta…");
  assert.equal(titleOf(`${"palavra ".repeat(7).trim()}…`), "Palavra palavra palavra palavra palavra palavra…");
  for (const text of ["palavra ".repeat(20), "x".repeat(200), "😀".repeat(61), "oi"]) assert.equal(titleOf(titleOf(text)), titleOf(text));
});

test("a pair of two asterisks is bold", () => {
  assert.deepEqual(boldParts("Foram **três** vezes."), [{ text: "Foram ", bold: false }, { text: "três", bold: true }, { text: " vezes.", bold: false }]);
  assert.deepEqual(boldParts("**um** e **dois**"), [{ text: "um", bold: true }, { text: " e ", bold: false }, { text: "dois", bold: true }]);
  assert.deepEqual(boldParts("nada"), [{ text: "nada", bold: false }]);
});

test("one that is not closed, is empty or holds only a space is text", () => {
  for (const text of ["Foram **três vezes.", "Foram três** vezes.", "****", "2 ** 3 ** 4", "**um\ndois**", "*um*", "# um"]) assert.deepEqual(boldParts(text), [{ text, bold: false }]);
  assert.deepEqual(boldParts("**um** e **dois"), [{ text: "um", bold: true }, { text: " e **dois", bold: false }]);
});

test("WhatsApp gets one asterisk, and a line without bold gets none", () => {
  assert.equal(boldForWhatsapp("**um** e **dois**, *três*"), "*um* e *dois*, *três*");
  assert.equal(boldForWhatsapp("**um e dois"), "**um e dois");
  assert.equal(withoutBold("**um** e **dois**"), "um e dois");
  assert.equal(firstLine("**um** só\noutra"), "um só");
});

test("the time stands before the first message, after a pause and on another day", () => {
  const at = (minutes: number, day = "2001-01-01") => ({ at: minutes * MINUTE, day });
  assert.equal(saysWhen(at(0), null), true);
  assert.equal(saysWhen(at(30), at(0)), false);
  assert.equal(saysWhen(at(31), at(0)), true);
  assert.equal(saysWhen(at(1, "2001-01-02"), at(0)), true);
});

test("the words of an answer under way change with the time", () => {
  const words = (seconds: number) => waitingWords(seconds * 1000);
  assert.deepEqual(words(-1), { text: "", next: 1000 });
  assert.deepEqual(words(0.9), { text: "", next: 1000 });
  assert.deepEqual(words(1), { text: "Pensando…", next: 3000 });
  assert.deepEqual(words(3), { text: "Buscando nas suas informações…", next: 8000 });
  assert.deepEqual(words(8), { text: "Montando a resposta…", next: 20_000 });
  assert.deepEqual(words(20), { text: "Está demorando mais que o normal. Ainda estou aqui.", next: null });
});
