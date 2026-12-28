// When a conversation is still open, its title, its times, and the bold of an answer. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { boldForWhatsapp, boldParts, buttonName, deletedWords, firstLine, foundWords, headsOf, openCookie, piecesOf, readOpenCookie, saidAbout, saysWhen, searches, stillOpen, titleOf, titleProblem, waitingWords, wholeAmounts, withoutBold, wordParts, writtenTitle } from "./talk.ts";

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

test("a title that a person writes is one line of at most 48 letters", () => {
  assert.equal(writtenTitle("  Obra\n da   sala \t"), "Obra da sala");
  assert.equal(titleProblem("a".repeat(48)), null);
  assert.equal(titleProblem(`  ${"é".repeat(24)}\n${"b".repeat(23)}  `), null);
  assert.equal(titleProblem("a".repeat(49)), "O título tem até 48 letras.");
  assert.equal(titleProblem("🎉".repeat(48)), null);
  assert.equal(titleProblem(""), null);
});

test("a title that the app cut may be saved as it is shown", () => {
  const cut = titleOf("a".repeat(80));
  assert.equal([...cut].length, 49);
  assert.equal(titleProblem(cut), null);
});

const bold = (piece: string, words: string) => wordParts(piece, words).map((p) => (p.bold ? `[${p.text}]` : p.text)).join("");

test("the words are bold in the piece whatever their capitals and accents", () => {
  assert.equal(bold("Levei o carro à revisão hoje", "REVISAO"), "Levei o carro à [revisão] hoje");
  assert.equal(bold("O cafe e o CAFÉ", "café"), "O [cafe] e o [CAFÉ]");
  assert.equal(bold("…são duas peças…", " pecas "), "…são duas [peças]…");
});

test("a sign, a quote and an emoji are characters like any other", () => {
  assert.equal(bold("deu 10% de desconto", "0%"), "deu 1[0%] de desconto");
  assert.equal(bold("o nome_do arquivo", "e_d"), "o nom[e_d]o arquivo");
  assert.equal(bold(`disse "sim" e saiu`, `"sim"`), `disse ["sim"] e saiu`);
  assert.equal(bold("festa 🎉🎉 ontem", "🎉🎉"), "festa [🎉🎉] ontem");
});

test("what comes before the first of the words is short, and starts at a word", () => {
  assert.equal(bold("…ar o material de limpeza e depois a revisão do carro", "revisão"), "…e depois a [revisão] do carro");
  assert.equal(bold("…um dois três quatro cinco revisão", "revisão"), "…quatro cinco [revisão]");
  assert.equal(bold("a".repeat(40) + "revisão", "revisão"), `…${"a".repeat(16)}[revisão]`);
  assert.equal(bold("revisão " + "b ".repeat(30) + "revisão", "revisão").startsWith("[revisão] b b"), true);
});

test("words that are not in the piece leave it with no bold", () => {
  assert.equal(bold("cortado antes das pala…", "palavras"), "cortado antes das pala…");
  assert.equal(bold("nada", ""), "nada");
});

test("the asterisks of a figure in bold are not shown, even when the cut left only one side", () => {
  assert.equal(bold("Foram **R$ 10,00** no mês", "10,00"), "Foram R$ [10,00] no mês");
  assert.equal(bold("…0,00** no mercado", "mercado"), "…0,00 no [mercado]");
  assert.equal(bold("a ** b", "**"), "a [**] b");
});

test("what was found is said with its number, and what deleting takes with its own", () => {
  assert.equal(foundWords(0, "luz"), "Nenhuma conversa com “luz”.");
  assert.equal(foundWords(1, " luz "), "1 conversa com “luz”");
  assert.equal(foundWords(25, "luz"), "25 conversas com “luz”");
  assert.equal(foundWords(50, "luz"), "50 conversas ou mais com “luz”");
  assert.equal(searches(" a "), false);
  assert.equal(searches("ab"), true);
  assert.equal(deletedWords(1), "A mensagem some. O que ela guardou no app continua.");
  assert.equal(deletedWords(3), "As 3 mensagens somem. O que ela guardou no app continua.");
});

test("an amount is one word, in bold or not, and nothing else changes", () => {
  assert.equal(wholeAmounts("Foram **R$ 1.234,56**, R$ 10,00 a mais e -R$ 5,00."), "Foram **R$\u00a01.234,56**, R$\u00a010,00 a mais e -\u2060R$\u00a05,00.");
  assert.equal(wholeAmounts("6x de R$ **100,00** e R$ -3,00"), "6x de R$\u00a0**100,00** e R$\u00a0-3,00");
  assert.equal(wholeAmounts("R$\u00a07,00 e R$8"), "R$\u00a07,00 e R$\u00a08");
  assert.equal(wholeAmounts("em R$ ou em dólar"), "em R$ ou em dólar");
});

test("an answer comes in paragraphs and lists, in its order", () => {
  assert.deepEqual(piecesOf("Foram três:\n- Feira, R$ 10,00\n- Pão\n\nQuer ver mais?"), [
    { items: null, text: "Foram três:" },
    { items: [{ mark: null, text: "Feira, R$ 10,00" }, { mark: null, text: "Pão" }] },
    { items: null, text: "Quer ver mais?" },
  ]);
  // The number that it was given stays: the person may answer with it.
  assert.deepEqual(piecesOf("Qual delas?\n\n1. Lavar\n   a garagem\n3) Varrer"), [{ items: null, text: "Qual delas?" }, { items: [{ mark: "1.", text: "Lavar\na garagem" }, { mark: "3)", text: "Varrer" }] }]);
  assert.deepEqual(piecesOf("uma linha\noutra"), [{ items: null, text: "uma linha\noutra" }]);
  assert.deepEqual(piecesOf("- a\nfim"), [{ items: [{ mark: null, text: "a" }] }, { items: null, text: "fim" }]);
  // Neither a figure in bold, a sum below zero nor a year is an item.
  for (const text of ["**R$ 10,00** no mês", "-R$ 5,00 na conta", "2031. Foi um bom ano"]) assert.deepEqual(piecesOf(text), [{ items: null, text }]);
});

test("what it is about is said again only when it changes", () => {
  const at = Date.parse("2031-08-20T15:00:00Z");
  const said = (minute: number, role: "user" | "assistant", about: string | null = null) => ({ at: at + minute * MINUTE, day: "2031-08-20", role, about });
  const heads = headsOf([said(0, "user", "Casa, Tarefas"), said(1, "assistant"), said(2, "user", "Casa, Tarefas"), said(3, "assistant"), said(4, "user", "Lembretes"), said(5, "assistant"), said(6, "user"), said(7, "assistant"), said(8, "user", "Lembretes")]);
  assert.deepEqual(heads.map((h) => h.about), ["Casa, Tarefas", null, null, null, "Lembretes", null, null, null, "Lembretes"]);
  assert.deepEqual(heads.map((h) => h.time), [true, false, false, false, true, false, true, false, true]);
  // One of before has none, and is as it was.
  assert.deepEqual(headsOf([said(0, "user"), said(1, "assistant")]), [{ time: true, about: null }, { time: false, about: null }]);
});

test("Resumo goes without saying, and only there", () => {
  assert.equal(saidAbout("Finanças, Resumo, agosto de 2031"), "Finanças, agosto de 2031");
  assert.equal(saidAbout("Finanças, Lançamentos, agosto de 2031"), "Finanças, Lançamentos, agosto de 2031");
  assert.equal(saidAbout("Nós, Viagens, Resumo, enfim"), "Nós, Viagens, Resumo, enfim");
});

test("the button that opens it says what goes on in it", () => {
  assert.equal(buttonName(0, false, "Abrir a conversa"), "Abrir a conversa");
  assert.equal(buttonName(0, true, "Abrir a conversa"), "Conversa, respondendo");
  assert.equal(buttonName(1, false, "Conversa"), "Conversa, 1 resposta nova");
  assert.equal(buttonName(2, true, "Conversa"), "Conversa, 2 respostas novas, respondendo");
});
