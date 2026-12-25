// The statement parser and the sorting into four kinds, on invented files. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { COLUMNS, INVOICE_COLUMNS, NOTHING, SUBCATEGORY_COLUMN, StatementError, afterCategory, cardsOf, centsToAmount, earlierImport, finals, givenBy, isInvoice, kindOf, otherInvoice, parseCsv, parseStatement, tally } from "./statement.ts";

const HEADER = COLUMNS.join(",");
type Cells = Partial<Record<(typeof COLUMNS)[number], string>>;
const BASE: Cells = {
  occurred_on: "2026-11-05",
  description: "Loja Exemplo",
  amount: "10.00",
  installment_number: "",
  installments: "",
  category: "Compras",
  payment_method: "credit_card",
  bank: "Banco Exemplo",
  card_last4: "1234",
  invoice_due_on: "2026-12-10",
  statement_text: "LOJA EXEMPLO",
  action: "import",
  reason: "",
};
const line = (cells: Cells = {}) => COLUMNS.map((c) => ({ ...BASE, ...cells })[c] ?? "").join(",");
const file = (...rows: string[]) => [HEADER, ...rows].join("\n") + "\n";
/** The second form: the same columns and, at the end, the total and the closing day. */
const row15 = (total = "310.45", closed = "2026-11-28", cells: Cells = {}) => `${line(cells)},${total},${closed}`;
const file15 = (...rows: string[]) => [`${HEADER},${INVOICE_COLUMNS.join(",")}`, ...rows].join("\n") + "\n";
/** The third: those and, after them, the subcategory. */
const file16 = (...rows: string[]) => [`${HEADER},${INVOICE_COLUMNS.join(",")},${SUBCATEGORY_COLUMN}`, ...rows].join("\n") + "\n";
const fails = (text: string, message: RegExp) =>
  assert.throws(() => parseStatement(text), (e: unknown) => e instanceof StatementError && message.test(e.message));

test("a quoted field with a comma and a doubled quote", () => {
  const text = file(line({ description: '"Padaria, Café ""Exemplo"""', statement_text: '"PADARIA, CAFE"' }));
  const [row] = parseStatement(text).rows;
  assert.equal(row.description, 'Padaria, Café "Exemplo"');
  assert.equal(row.statementText, "PADARIA, CAFE");
});

test("a quoted field across two lines keeps the line numbers of the rows after it", () => {
  const text = file(line({ statement_text: '"linha um\nlinha dois"' }), line({ amount: "abc" }));
  fails(text, /^Linha 4: o valor "abc"/);
});

test("CRLF line ends and a BOM are read", () => {
  const text = "\uFEFF" + [HEADER, line(), line({ amount: "20.50" })].join("\r\n") + "\r\n";
  const s = parseStatement(text);
  assert.equal(s.rows.length, 2);
  assert.equal(s.rows[1].cents, 2050);
  assert.equal(s.bank, "Banco Exemplo");
  assert.equal(s.invoiceDueOn, "2026-12-10");
});

test("a wrong header is refused", () => {
  fails(file(line()).replace("occurred_on,", "date,"), /^Linha 1: as colunas/);
  fails(HEADER.replace(",reason", "") + "\n" + line() + "\n", /^Linha 1/);
});

test("what is no statement is refused in words of the app, with no name of a column", () => {
  const named = new RegExp([...COLUMNS, ...INVOICE_COLUMNS, SUBCATEGORY_COLUMN, "credit_card", "import", "skip"].map((w) => `\\b${w}\\b`).join("|"));
  const refused = (text: string, message: RegExp) =>
    assert.throws(() => parseStatement(text), (e: unknown) => e instanceof StatementError && message.test(e.message) && !named.test(e.message));
  for (const other of ["%PDF-1.7\n1 0 obj \"a\"b", "\uFFFDPNG\r\n\u0000\u0000", "data;valor\n01/02/2031;10,00", '"nome","total"\n"a","1"', "<!DOCTYPE html>\n<p>"]) refused(other, /^Este arquivo não parece a fatura do cartão\. /);
  refused("", /^O arquivo está vazio/);
  refused(file(line()).replace("occurred_on,", ""), /^Linha 1: as colunas/);
  refused(file(line({ payment_method: "pix" })), /^Linha 2: a forma de pagamento é "pix", e não cartão de crédito/);
  refused(file(line({ action: "maybe" })), /^Linha 2: não entendi se a linha é para importar ou ignorar \("maybe"\)/);
});

test("the three forms of the header are read; any other is refused", () => {
  const old = parseStatement(file(line()));
  assert.deepEqual([old.invoiceTotal, old.invoiceClosedOn], [null, null]);
  const now = parseStatement(file15(row15(), row15()));
  assert.deepEqual([now.invoiceTotal, now.invoiceClosedOn, now.rows.length], ["310.45", "2026-11-28", 2]);
  const last = parseStatement(file16(`${row15()},Livros`, `${row15()},`));
  assert.deepEqual([last.invoiceTotal, last.invoiceClosedOn, last.rows.length], ["310.45", "2026-11-28", 2]);
  const both = /^Linha 1: as colunas não são as da fatura/;
  fails(`${HEADER},invoice_total\n${line()},310.45\n`, both);
  fails(`${HEADER},invoice_closed_on,invoice_total\n${row15()}\n`, both);
  fails(`${HEADER},${INVOICE_COLUMNS.join(",")},more\n${row15()},x\n`, both);
  fails(`${HEADER},subcategory\n${line()},Livros\n`, both);
  fails(`${HEADER},subcategory,${INVOICE_COLUMNS.join(",")}\n${line()},Livros,310.45,2026-11-28\n`, both);
  fails(`${HEADER},${INVOICE_COLUMNS.join(",")},subcategory,more\n${row15()},Livros,x\n`, both);
});

test("the subcategory of a row: trimmed, may be empty, at most 40 letters; the other forms have none", () => {
  const of = (cell: string) => parseStatement(file16(`${row15()},${cell}`)).rows[0].subcategory;
  assert.deepEqual(["Livros", "  Livros ", "", "   ", '"Papel, caneta"', "x".repeat(40)].map(of), ["Livros", "Livros", "", "", "Papel, caneta", "x".repeat(40)]);
  fails(file16(`${row15()},`, `${row15()},${"x".repeat(41)}`), /^Linha 3: a subcategoria passa de 40 letras/);
  for (const text of [file(line()), file15(row15())]) assert.equal(parseStatement(text).rows[0].subcategory, "");
});

test("the same rows with and without the subcategory differ in nothing else", () => {
  const cells = [{ amount: "12.34" }, { installment_number: "1", installments: "3" }];
  const [before, now] = [file15(...cells.map((c) => row15(undefined, undefined, c))), file16(...cells.map((c) => `${row15(undefined, undefined, c)},Livros`))].map(parseStatement);
  assert.deepEqual({ ...now, rows: now.rows.map((r) => ({ ...r, subcategory: "" })) }, before);
});

test("a name of the file in a category: the one it has, whatever the capitals, else a new one", () => {
  const all = [{ id: "books", name: "Livros" }, { id: "ice", name: "Gelo É" }];
  assert.deepEqual(givenBy("LIVROS", all), { id: "books", fresh: "" });
  assert.deepEqual(givenBy("gelo é", all), { id: "ice", fresh: "" });
  assert.deepEqual(givenBy("gelo e", all), { id: "", fresh: "gelo e" });
  assert.deepEqual(givenBy("Livros", []), { id: "", fresh: "Livros" });
  assert.deepEqual(givenBy("", all), NOTHING);
});

test("after a change of category: what was chosen by hand is emptied, and with nothing chosen the file says it again", () => {
  const other = [{ id: "rent", name: "Aluguel" }];
  assert.equal(afterCategory(undefined, other), undefined);
  assert.deepEqual(afterCategory({ id: "books", fresh: "" }, other), NOTHING);
  assert.deepEqual(afterCategory({ id: "", fresh: "Mapas" }, other), NOTHING);
  assert.deepEqual(afterCategory(NOTHING, other), NOTHING);
  assert.deepEqual(afterCategory({ id: "rent", fresh: "" }, other), { id: "rent", fresh: "" });
});

test("a row with the columns of the other form is refused", () => {
  fails(file15(row15(), line()), /^Linha 3: tem 13 colunas, e não 15/);
  fails(file(line(), row15()), /^Linha 3: tem 15 colunas, e não 13/);
  fails(file15(`${line()},310.45`), /^Linha 2: tem 14 colunas, e não 15/);
});

test("the total of the invoice: the same on every row, in cents, not negative", () => {
  fails(file15(row15(), row15(), row15("310.46")), /^Linha 4: o total da fatura muda de 310\.45 para 310\.46/);
  fails(file15(row15("-310.45")), /^Linha 2: o total da fatura "-310\.45" é negativo/);
  fails(file15(row15('"1.310,45"')), /^Linha 2: o total da fatura "1\.310,45" não é um número/);
  fails(file15(row15("")), /^Linha 2: o total da fatura "" não é um número/);
  assert.equal(parseStatement(file15(row15("0.00"))).invoiceTotal, "0.00");
});

test("the closing day: the same on every row, a real date, not after the due date", () => {
  fails(file15(row15(), row15("310.45", "2026-11-27")), /^Linha 3: o fechamento muda de 2026-11-28 para 2026-11-27/);
  fails(file15(row15("310.45", "2026-11-31")), /^Linha 2: o fechamento "2026-11-31" não é uma data/);
  fails(file15(row15("310.45", "")), /^Linha 2: o fechamento "" não é uma data/);
  fails(file15(row15("310.45", "2026-12-11")), /^Linha 2: o fechamento 2026-12-11 é depois do vencimento 2026-12-10/);
  assert.equal(parseStatement(file15(row15("310.45", "2026-12-10"))).invoiceClosedOn, "2026-12-10");
});

test("what comes back from the browser: both values, or neither", () => {
  assert.ok(isInvoice(null, null, "2026-12-10"));
  assert.ok(isInvoice("310.45", "2026-12-10", "2026-12-10"));
  for (const [total, closed] of [["310.45", null], [null, "2026-11-28"], ["-1.00", "2026-11-28"], ["310,45", "2026-11-28"], ["310.45", "2026-12-11"], [310.45, "2026-11-28"], [undefined, undefined]]) {
    assert.equal(isInvoice(total, closed, "2026-12-10"), false);
  }
});

test("rows are added up in cents", () => {
  assert.deepEqual(tally([{ cents: 10 }, { cents: 20 }, { cents: -5 }]), { count: 3, amount: 0.25 });
  assert.deepEqual(tally([]), { count: 0, amount: 0 });
});

test("a varying bank or due date is refused, naming the line", () => {
  fails(file(line(), line({ bank: "Outro Banco" })), /^Linha 3: o banco muda/);
  fails(file(line(), line(), line({ invoice_due_on: "2027-01-10" })), /^Linha 4: o vencimento muda/);
});

test("dates and amounts that do not parse are refused", () => {
  fails(file(line({ occurred_on: "2026-02-30" })), /^Linha 2: a data/);
  fails(file(line({ occurred_on: "05/11/2026" })), /^Linha 2: a data/);
  fails(file(line({ amount: '"10,00"' })), /^Linha 2: o valor/);
  fails(file(line({ amount: "10.5" })), /^Linha 2: o valor/);
});

test("only one of the two instalment fields set is refused", () => {
  fails(file(line({ installment_number: "2" })), /^Linha 2: só um dos dois/);
  fails(file(line({ installments: "6" })), /^Linha 2: só um dos dois/);
  fails(file(line({ installment_number: "7", installments: "6" })), /^Linha 2: a parcela/);
});

test("other fields are checked", () => {
  fails(file(line({ payment_method: "pix" })), /^Linha 2: a forma de pagamento/);
  fails(file(line({ card_last4: "12" })), /^Linha 2: o final do cartão/);
  fails(file(line({ action: "maybe" })), /^Linha 2: não entendi se a linha/);
  fails(file(line() + ",extra"), /^Linha 2: tem 14 colunas/);
  fails(file(line({ description: '"aberto' })), /aspas/);
});

test("a file over 500 rows or 300 KB is refused", () => {
  fails(file(...Array.from({ length: 501 }, () => line())), /mais de 500 linhas/);
  fails(file(line({ statement_text: "x".repeat(400) })).repeat(1).padEnd(310 * 1024, "\n"), /300 KB/);
});

test("the four kinds: the rules decide, not the action", () => {
  const s = parseStatement(
    file(
      line(), // purchase
      line({ installment_number: "1", installments: "6" }), // purchase in 6
      line({ installment_number: "3", installments: "6", action: "import" }), // instalment 3 marked import
      line({ installment_number: "2", installments: "4", action: "skip" }), // instalment 2 marked skip
      line({ amount: "-25.00", action: "import" }), // a credit marked import
      line({ action: "skip", reason: "annual fee", category: "" }), // ignored
      line({ amount: "0.00" }), // zero: not a purchase
    ),
  );
  assert.deepEqual(s.rows.map(kindOf), ["purchase", "purchase", "earlier", "earlier", "credit", "ignored", "ignored"]);
  assert.equal(s.rows[1].installments, 6);
  assert.equal(s.rows[4].cents, -2500);
  assert.equal(s.rows[5].reason, "annual fee");
});

test("an instalment 1 of 1 is a single purchase", () => {
  const [row] = parseStatement(file(line({ installment_number: "1", installments: "1" }))).rows;
  assert.equal(row.installments, null);
  assert.equal(kindOf(row), "purchase");
});

test("cents and amounts", () => {
  assert.equal(centsToAmount(123456), "1234.56");
  assert.equal(centsToAmount(5), "0.05");
  assert.equal(centsToAmount(-2500), "-25.00");
  assert.deepEqual(parseCsv("a,b\n\n"), [{ line: 1, fields: ["a", "b"] }]);
});

test("the cards of a statement: each once, in ascending order, none for a row without one", () => {
  const rows = parseStatement(file(line({ card_last4: "8080" }), line({ card_last4: "" }), line({ card_last4: "0042" }), line({ card_last4: "8080" }))).rows;
  assert.deepEqual(cardsOf(rows.map((r) => r.cardLast4)), ["0042", "8080"]);
  assert.deepEqual(cardsOf([null, null]), []);
});

test("the cards in words", () => {
  assert.equal(finals([]), "");
  assert.equal(finals(["0042"]), "final 0042");
  assert.equal(finals(["0042", "8080"]), "finais 0042 e 8080");
  assert.equal(finals(["0042", "7311", "8080"]), "finais 0042, 7311 e 8080");
});

test("a statement was imported before only when an import shares a card with it, or when one of them has none", () => {
  const imported = (...cards: string[]) => ({ cards });
  const other = imported("0042", "7311");
  assert.equal(earlierImport(["8080"], []), null);
  assert.deepEqual(earlierImport(["8080"], [other]), { same: null, others: [other] });
  assert.equal(earlierImport(["7311", "8080", "9393"], [other])?.same, other);
  assert.equal(earlierImport([], [other])?.same, other);
  const bare = imported();
  assert.equal(earlierImport(["8080"], [bare])?.same, bare);
  assert.equal(earlierImport([], [bare])?.same, bare);
  // The one of the same card is found behind a newer one of another card; of two, the first given is taken.
  const own = imported("8080");
  assert.equal(earlierImport(["8080"], [other, own, imported("8080")])?.same, own);
});

test("the sentence about the other invoices of the bank with the same due date", () => {
  assert.equal(
    otherInvoice("Banco Exemplo", [["7311", "0042"]], ["8080"]),
    "Outra fatura do Banco Exemplo com este vencimento já foi importada, dos cartões de final 0042 e 7311. Esta é do final 8080.",
  );
  assert.equal(
    otherInvoice("Banco Exemplo", [["0042"]], ["7311", "8080"]),
    "Outra fatura do Banco Exemplo com este vencimento já foi importada, do cartão de final 0042. Esta é dos finais 7311 e 8080.",
  );
  assert.equal(
    otherInvoice("Banco Exemplo", [["7311"], ["0042"]], ["8080"]),
    "Outras 2 faturas do Banco Exemplo com este vencimento já foram importadas, dos cartões de final 0042 e 7311. Esta é do final 8080.",
  );
});
