// What a record keeps of a file, and the words. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FILES_PER_ENTRY, FILE_LOST, MAX_FILE_BYTES, ONLY_FILES, SAVED_WITHOUT_IT, fileKind, fileMeta, fileProblem, filesOver, goesWith, heldFiles, keptAlone, pdfProblem, savedWithout, sentName, sizeText,
  startsAsPdf, titleOfFile, withFiles,
} from "./files.ts";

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

const bytes = (text: string, size = text.length) => Uint8Array.from({ length: size }, (_, i) => text.charCodeAt(i) || 0);
test("a PDF is known by how its bytes begin", () => {
  assert.ok(startsAsPdf(bytes("%PDF-1.7\n")));
  assert.ok(startsAsPdf(bytes(`${" ".repeat(900)}%PDF-1.4`)));
  assert.ok(!startsAsPdf(bytes(`${" ".repeat(1024)}%PDF-1.4`)));
  for (const other of ["", "PK\x03\x04", "PDF", "um texto"]) assert.ok(!startsAsPdf(bytes(other)));
});
test("what is sent as a file is kept only when it is a PDF of up to 10 MB, whatever the message says", () => {
  const said = { name: "teste.pdf", type: "application/pdf" };
  assert.equal(pdfProblem(bytes("%PDF-1.7", MAX_FILE_BYTES), said), null);
  assert.equal(pdfProblem(bytes("%PDF-1.7"), { name: "teste", type: "application/octet-stream" }), null);
  assert.equal(pdfProblem(bytes("%PDF-1.7", MAX_FILE_BYTES + 1), said), "teste.pdf tem 10,1 MB e não foi enviado. O limite é 10 MB.");
  assert.equal(pdfProblem(bytes("PK\x03\x04"), said), "Só consigo guardar fotos e PDF.");
  assert.equal(pdfProblem(bytes("a;b"), { name: "teste.csv", type: "text/csv" }), ONLY_FILES);
  // One whose bytes did not come: only a PDF is asked for again.
  assert.equal(pdfProblem(bytes(""), said), FILE_LOST);
  assert.equal(pdfProblem(bytes(""), { name: "teste.mp4", type: "video/mp4" }), ONLY_FILES);
});
test("the name kept of a file, and what a record made only of it is called", () => {
  assert.equal(sentName("teste.pdf"), "teste.pdf");
  assert.equal(sentName(" um\n nome \u0000.pdf "), "um nome .pdf");
  for (const none of [null, "", " \n"]) assert.equal(sentName(none), "arquivo.pdf");
  assert.equal(sentName(" ", "O arquivo"), "O arquivo");
  assert.equal(sentName("á".repeat(300)), "á".repeat(200));
  assert.equal(sentName("🏠".repeat(300)), "🏠".repeat(200)); // never half of one
  assert.equal(titleOfFile("Um teste.v2.PDF"), "Um teste.v2");
  assert.equal(titleOfFile("teste"), "teste");
  assert.equal(titleOfFile(".pdf"), ".pdf");
});
test("what the assistant says of files, one and many", () => {
  assert.equal(withFiles(1), "com 1 arquivo");
  assert.equal(withFiles(3), "com 3 arquivos");
  assert.equal(heldFiles(1), "O registro ficou com 1 arquivo.");
  assert.equal(filesOver(1), "Um registro guarda até 10 anexos. 1 arquivo não foi enviado.");
  assert.equal(filesOver(2), "Um registro guarda até 10 anexos. 2 arquivos não foram enviados.");
  assert.equal(keptAlone("teste"), "Guardei “teste” em Registros, só para você. Para dar um nome melhor ou uma data de vencimento, abra o registro no app.");
  assert.equal(FILE_LOST, "Não consegui guardar o arquivo. Mande de novo.");
  assert.ok(SAVED_WITHOUT_IT.startsWith(FILE_LOST));
});
