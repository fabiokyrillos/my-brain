// What a record keeps of a file, and the words. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { FILES_PER_ENTRY, MAX_FILE_BYTES, fileKind, fileMeta, fileProblem, goesWith, savedWithout, sizeText } from "./files.ts";

const MB = 1024 * 1024;

test("a photo or a PDF, by the type that the device gives, or by the name when it gives none", () => {
  assert.equal(fileKind({ type: "image/png", name: "teste.png" }), "photo");
  assert.equal(fileKind({ type: "application/pdf", name: "teste" }), "pdf");
  assert.equal(fileKind({ type: "", name: "TESTE.HEIC" }), "photo");
  assert.equal(fileKind({ type: "", name: "teste.pdf" }), "pdf");
  assert.equal(fileKind({ type: "application/zip", name: "teste.pdf" }), null);
  assert.equal(fileKind({ type: "", name: "teste.docx" }), null);
  assert.equal(fileKind({ type: "text/plain", name: "teste.txt" }), null);
});

test("a size in words", () => {
  assert.equal(sizeText(1), "1 KB");
  assert.equal(sizeText(87 * 1024), "87 KB");
  assert.equal(sizeText(1000 * 1024), "1 MB");
  assert.equal(sizeText(2.34 * MB), "2,3 MB");
  assert.equal(sizeText(MAX_FILE_BYTES), "10 MB");
  assert.equal(sizeText(MAX_FILE_BYTES + 1), "10,1 MB");
  assert.equal(sizeText(31 * MB), "31 MB");
  assert.equal(fileMeta({ mime_type: "image/jpeg", size_bytes: 3 * MB }), "Foto · 3 MB");
  assert.equal(fileMeta({ mime_type: "application/pdf", size_bytes: null }), "PDF");
});

test("what is not kept is said with its name", () => {
  const pdf = { name: "teste.pdf", kind: "pdf" as const };
  assert.equal(fileProblem({ ...pdf, size: MAX_FILE_BYTES }, FILES_PER_ENTRY - 1), null);
  assert.equal(fileProblem({ ...pdf, size: 17.5 * MB }, 0), "teste.pdf tem 17,5 MB e não foi enviado. O limite é 10 MB.");
  assert.equal(fileProblem({ name: "teste.docx", kind: null, size: 20 * MB }, 0), "teste.docx não foi enviado: só fotos e PDF.");
  assert.equal(fileProblem({ ...pdf, size: 0 }, 0), "teste.pdf está vazio e não foi enviado.");
  assert.equal(fileProblem({ ...pdf, size: 1 }, FILES_PER_ENTRY), "Um registro guarda até 10 anexos.");
});

test("what goes with a record", () => {
  assert.equal(goesWith(0), undefined);
  assert.equal(goesWith(1), "O anexo vai junto e não volta.");
  assert.equal(goesWith(5), "Os 5 anexos vão junto e não voltam.");
});

test("a record saved without some of its files says how many", () => {
  assert.equal(savedWithout(1), "Registro salvo, mas 1 arquivo não foi enviado. Tente anexar de novo.");
  assert.equal(savedWithout(3), "Registro salvo, mas 3 arquivos não foram enviados. Tente anexar de novo.");
});
