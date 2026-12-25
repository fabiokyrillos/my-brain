// "Exportar meus dados": the answer read as text, the cells, the sheets and the words, on invented rows. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { inflateRawSync } from "node:zlib";
import { cellOf, fieldsOf, fileName, indenter, names, readMe, rowReader, saysExport, sheetOf } from "./export.ts";
import { exportZip } from "./export-file.ts";

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
/** The answer as the database writes it, cut in pieces of `size` characters. */
const cut = (text: string, size: number) => Array.from({ length: Math.ceil(text.length / size) }, (_, i) => text.slice(i * size, (i + 1) * size));

test("a cell of each kind", () => {
  const cells: [raw: string, cell: string][] = [
    ["null", ""],
    ["true", "sim"],
    ["false", "não"],
    ["1234.50", "1234,50"],
    ["-0.125", "-0,125"],
    ["123456789.99", "123456789,99"],
    ["12345678901234567890.10", "12345678901234567890,10"],
    ["7", "7"],
    ['"2031-05-17"', "2031-05-17"],
    ['"2031-05-17T12:30:00.123456+00:00"', "2031-05-17T12:30:00.123456+00:00"],
    ['"Pão de queijo 🌱"', "Pão de queijo 🌱"],
    ['""', ""],
    ['"a;b"', '"a;b"'],
    ['"disse \\"oi\\""', '"disse ""oi"""'],
    ['"uma\\nduas"', '"uma\nduas"'],
    ['{\n  "a b": 1.50,\n  "c": [\n    "x  \\" y",\n    null\n  ]\n}', '"{""a b"":1.50,""c"":[""x  \\"" y"",null]}"'],
    ["[]", "[]"],
    ['[1.50, 2]', "[1.50,2]"],
  ];
  for (const [raw, cell] of cells) assert.equal(cellOf(raw), cell, raw);
});

test("a text that would be a formula gets an apostrophe, and a number keeps its sign", () => {
  for (const text of ["=1+1", "+55", "-10", "@soma", "\t=1+1", "\n=1+1", "\r\n-1", "  +1", "\u0001=1", "\u00a0@x"]) assert.equal(cellOf(JSON.stringify(text)).replace(/^"/, "")[0], "'", JSON.stringify(text));
  assert.equal(cellOf('"=a;b"'), '"\'=a;b"');
  for (const text of ["a=1", "\tum texto", "\num texto", "1-2", "'=1"]) assert.ok(!cellOf(JSON.stringify(text)).replace(/^"/, "").startsWith("'") || text.startsWith("'"), JSON.stringify(text));
  assert.equal(cellOf("-10.5"), "-10,5");
});

test("a row with every kind of value is read as it came, however it is laid out", () => {
  const row = '{"id": "a", "n": -1.50, "ok": true, "no": null, "t": "\\\\\\" , } ] é \\u00e9", "j": {"a": [1, {"b": "}"}], "c": "\\\\"}, "l": [], "last": 10}';
  const fields = { id: '"a"', n: "-1.50", ok: "true", no: "null", t: '"\\\\\\" , } ] é \\u00e9"', j: '{"a": [1, {"b": "}"}], "c": "\\\\"}', l: "[]", last: "10" };
  assert.deepEqual(Object.fromEntries(fieldsOf(row)), fields);
  const laid = indenter()(row);
  assert.deepEqual(JSON.parse(laid), JSON.parse(row));
  assert.deepEqual([...fieldsOf(laid).keys()], Object.keys(fields));
  assert.equal(fieldsOf(laid).get("n"), "-1.50");
  assert.deepEqual(fieldsOf("{}"), new Map());
});

const ANSWER = `{"member": "${id(1)}", "tables": {"trips": [{"id": "${id(30)}", "title": null}], "empty": [], "cities": [{"id": "${id(20)}", "name": "=Vila; Nova"}], "things": [{"id": "${id(40)}", "price": 10.00, "trip_id": "${id(30)}", "group_id": "${id(50)}", "made_by": "${id(1)}", "parent_id": "${id(41)}", "secret_id": "${id(99)}", "city_name": "x", "city_id": null}, {"id": "${id(41)}", "price": -0.5, "trip_id": null, "group_id": "${id(98)}", "made_by": null, "parent_id": null, "secret_id": null, "city_name": "y", "city_id": "${id(20)}"}], "groups": [{"id": "${id(50)}", "name": "Grupo"}], "members": [{"id": "${id(1)}", "display_name": "Ana Teste"}]}, "exported_at": "2031-05-17T12:00:00+00:00"}`;

test("the rows are told with their tables, and the lines laid out, wherever the answer is cut", () => {
  const whole = indenter()(ANSWER);
  assert.equal(whole, JSON.stringify(JSON.parse(ANSWER), null, 2).replaceAll('"price": 10,', '"price": 10.00,'));
  for (const size of [1, 2, 3, 7, 64, 5000]) {
    const got: [string, unknown][] = [];
    const reader = rowReader((table, row) => got.push([table, JSON.parse(row)]));
    const laid = indenter();
    let out = "";
    for (const piece of cut(ANSWER, size)) {
      assert.ok(!reader.whole());
      reader.read(piece);
      out += laid(piece);
    }
    assert.ok(reader.whole());
    assert.equal(out, whole, `in pieces of ${size}`);
    assert.deepEqual(got, Object.entries(JSON.parse(ANSWER).tables as Record<string, unknown[]>).flatMap(([table, rows]) => rows.map((row) => [table, row])));
  }
});

/** The two rows of "things", with a name beside each id of another table that has names, in the answer. */
const THINGS = [
  ["id", "price", "trip_id", "trip_name", "group_id", "group_name", "made_by", "made_by_name", "parent_id", "secret_id", "city_name", "city_id", "city_id_name"],
  [id(40), "10,00", id(30), "", id(50), "Grupo", id(1), "Ana Teste", id(41), id(99), "x", "", ""],
  [id(41), "-0,5", "", "", id(98), "", "", "", "", "", "y", id(20), "\"'=Vila; Nova\""],
]
  .map((cells) => `${cells.join(";")}\r\n`)
  .join("");

test("a name stands beside the id of a row of another table, whichever comes first", () => {
  const known = names();
  const rows: string[] = [];
  rowReader((table, row) => {
    known.learn(table, row);
    if (table === "things") rows.push(row);
  }).read(ANSWER);
  known.done();
  assert.deepEqual(known.tables, ["trips", "cities", "things", "groups", "members"]);
  const sheet = sheetOf("things", rows[0], known);
  assert.equal(sheet.head + rows.map(sheet.line).join(""), `\ufeff${THINGS}`);
});

test("the whole file: the exact copy, what to read, and a sheet for each table that has rows", async () => {
  const bytes = new TextEncoder().encode(ANSWER.replace("Ana Teste", "Ana 🌱"));
  // Cut inside a character too.
  const pieces = async function* () {
    for (let i = 0; i < bytes.length; i += 5) yield bytes.subarray(i, i + 5);
  };
  const file = Buffer.concat(await Array.fromAsync(exportZip(pieces(), { name: "Ana Teste", now: new Date("2031-05-17T02:05:00Z"), timeZone: "America/Recife" })));
  const read = new Map<string, string>();
  for (let at = 0; file.readUInt32LE(at) === 0x04034b50; ) {
    const from = at + 30 + file.readUInt16LE(at + 26);
    const end = file.indexOf(Buffer.from([0x50, 0x4b, 7, 8]), from);
    read.set(file.toString("utf8", at + 30, from), inflateRawSync(file.subarray(from, end)).toString("utf8"));
    at = end + 16;
  }
  assert.deepEqual([...read.keys()], ["dados.json", "LEIA-ME.txt", ...["trips", "cities", "things", "groups", "members"].map((t) => `planilhas/${t}.csv`)]);
  assert.deepEqual(JSON.parse(read.get("dados.json")!), JSON.parse(ANSWER.replace("Ana Teste", "Ana 🌱")));
  assert.match(read.get("dados.json")!, /"price": 10\.00,\n/);
  assert.equal(read.get("planilhas/things.csv"), `\ufeff${THINGS.replace("Ana Teste", "Ana 🌱")}`);
  assert.match(read.get("LEIA-ME.txt")!, /Feita em 16 de maio de 2031, às 23:05 \(America\/Recife\)/);
});

test("an answer cut short makes no file", async () => {
  const short = async function* () {
    yield new TextEncoder().encode(ANSWER.slice(0, -40));
  };
  await assert.rejects(Array.fromAsync(exportZip(short(), { name: "Ana", now: new Date(), timeZone: "UTC" })), /cut short/);
});

test("the name of the file is of the day of the zone", () => {
  const now = new Date("2031-05-17T01:30:00Z");
  assert.equal(fileName(now, "America/Recife"), "my-brain-2031-05-16.zip");
  assert.equal(fileName(now, "Asia/Tokyo"), "my-brain-2031-05-17.zip");
  assert.equal(fileName(new Date("2031-12-31T23:30:00Z"), "Europe/Berlin"), "my-brain-2032-01-01.zip");
});

test("what there is to read says whose copy it is, each sheet, and what is not in it", () => {
  const text = readMe({ name: "Ana Teste", now: new Date("2031-05-17T12:00:00Z"), timeZone: "America/Recife", tables: ["transactions", "made_later"] });
  for (const line of ["É a cópia de Ana Teste: tem o que é da casa e o que é só seu.", "planilhas/transactions.csv: os lançamentos, com as parcelas.", "planilhas/made_later.csv: outros dados do My Brain.", "O que é só da outra pessoa da casa."]) assert.ok(text.includes(`${line}\r\n`), line);
});

test("an answer that says where the copy is taken", () => {
  assert.ok(saysExport("Em “Conta e mais”, “Exportar meus dados”."));
  assert.ok(!saysExport("Exportei a fatura."));
});
