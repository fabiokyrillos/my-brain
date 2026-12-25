import { indenter, names, readMe, rowReader, sheetOf } from "./export.ts";
import { type ZipFile, unpacked, zip } from "./zip.ts";
import { localParts } from "./time.ts";

type Who = { name: string; now: Date; timeZone: string };

/**
 * The file of "Exportar meus dados", made as it is sent, from the answer of `export_data` as it arrives. The answer is read
 * twice, once for "dados.json" and once for the sheets, and between the two it is kept only as "dados.json" is in the ZIP:
 * packed, in memory, for as long as the file is being sent. Asked for once, so every part says the same.
 */
export const exportZip = (answer: AsyncIterable<Uint8Array>, who: Who) => {
  const { date, time } = localParts(who.now, who.timeZone);
  return zip(files(answer, who), date, time);
};

async function* files(answer: AsyncIterable<Uint8Array>, { name, now, timeZone }: Who): AsyncGenerator<ZipFile> {
  const known = names();
  const kept: Buffer[] = [];
  yield { name: "dados.json", text: exact(answer, known.learn), kept };
  known.done();
  yield { name: "LEIA-ME.txt", text: [readMe({ name, now, timeZone, tables: known.tables })] };

  const rows = rowsOf(unpacked(kept));
  let next = await rows.next();
  while (!next.done) {
    const { table, row: first } = next.value;
    const sheet = sheetOf(table, first, known);
    const text = async function* () {
      yield sheet.head;
      for (; !next.done && next.value.table === table; next = await rows.next()) yield sheet.line(next.value.row);
    };
    yield { name: `planilhas/${table}.csv`, text: text() };
  }
}

/** The answer with a line for each thing, telling of each of its rows on the way. */
async function* exact(answer: AsyncIterable<Uint8Array>, tell: (table: string, row: string) => void) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const indented = indenter();
  const rows = rowReader(tell);
  for await (const bytes of answer) {
    const text = decoder.decode(bytes, { stream: true });
    rows.read(text);
    yield indented(text);
  }
  decoder.decode();
  // One cut short is no copy: better no file than one that looks whole.
  if (!rows.whole()) throw Object.assign(new Error("the answer was cut short"), { code: "cut_short" });
  yield "\n";
}

async function* rowsOf(texts: AsyncIterable<string>) {
  let found: { table: string; row: string }[] = [];
  const rows = rowReader((table, row) => found.push({ table, row }));
  for await (const text of texts) {
    rows.read(text);
    yield* found;
    found = [];
  }
}
