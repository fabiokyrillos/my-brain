import { Readable, pipeline } from "node:stream";
import { crc32, createDeflateRaw, createInflateRaw } from "node:zlib";

// A ZIP written by hand as it is sent, with no dependency: nothing of it is kept but the list of its files, which goes at
// its end. The size of a file is known only when it is all written, so it comes after it. Tested in zip.test.ts.

/** A file of the ZIP. `kept`: takes what the file became, packed, for who reads it again (`unpacked`). */
export type ZipFile = { name: string; text: Iterable<string> | AsyncIterable<string>; kept?: Buffer[] };

/** Its size comes after it (bit 3), and its name is in UTF-8 (bit 11). */
const FLAGS = 0x0808;
const DEFLATED = 8;
const VERSION = 20;
/** Above this a ZIP is written in another way. The database cannot give an answer as large. */
const MOST = 0xffffffff;
/** What is packed at a time, in characters. */
const PIECE = 64 * 1024;

/** A record of the format: its mark, then its numbers, each with how many bytes it takes. */
function record(mark: number, ...numbers: [value: number, bytes: 2 | 4][]) {
  const out = Buffer.alloc(4 + numbers.reduce((sum, [, bytes]) => sum + bytes, 0));
  let at = out.writeUInt32LE(mark);
  for (const [value, bytes] of numbers) at = out.writeUIntLE(value, at, bytes);
  return out;
}

/** `day` and `time` ("2026-12-24", "22:05"): what each file says of when it was made. */
export async function* zip(files: Iterable<ZipFile> | AsyncIterable<ZipFile>, day: string, time: string): AsyncGenerator<Buffer> {
  const [year, month, date] = day.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const made: [number, 2][] = [
    [(hour << 11) | (minute << 5), 2],
    [((year - 1980) << 9) | (month << 5) | date, 2],
  ];
  const list: Buffer[] = [];
  let at = 0;

  for await (const file of files) {
    const name = Buffer.from(file.name);
    const start = at;
    let [crc, size, packed] = [0, 0, 0];
    const bytes = async function* () {
      for await (const text of pieces(file.text)) {
        const piece = Buffer.from(text);
        crc = crc32(piece, crc);
        size += piece.length;
        yield piece;
      }
    };

    const head = Buffer.concat([record(0x04034b50, [VERSION, 2], [FLAGS, 2], [DEFLATED, 2], ...made, [0, 4], [0, 4], [0, 4], [name.length, 2], [0, 2]), name]);
    yield head;
    // What goes wrong in the text destroys `deflate` with that error, which is thrown here; leaving the loop ends the text.
    const deflate = createDeflateRaw();
    pipeline(Readable.from(bytes()), deflate, () => {});
    for await (const chunk of deflate as AsyncIterable<Buffer>) {
      file.kept?.push(chunk);
      packed += chunk.length;
      yield chunk;
    }
    const foot = record(0x08074b50, [crc, 4], [packed, 4], [size, 4]);
    yield foot;
    at += head.length + packed + foot.length;
    if (at > MOST || size > MOST) throw new Error("too large for a ZIP");
    list.push(Buffer.concat([record(0x02014b50, [VERSION, 2], [VERSION, 2], [FLAGS, 2], [DEFLATED, 2], ...made, [crc, 4], [packed, 4], [size, 4], [name.length, 2], [0, 2], [0, 2], [0, 2], [0, 2], [0, 4], [start, 4]), name]));
  }

  const listed = Buffer.concat(list);
  yield Buffer.concat([listed, record(0x06054b50, [0, 2], [0, 2], [list.length, 2], [list.length, 2], [listed.length, 4], [at, 4], [0, 2])]);
}

/** Small texts put together, so that each is not packed by itself. */
async function* pieces(texts: ZipFile["text"]) {
  let held = "";
  for await (const text of texts) {
    held += text;
    if (held.length < PIECE) continue;
    yield held;
    held = "";
  }
  if (held) yield held;
}

/** The text of a file that was kept packed. */
export const unpacked = (kept: Buffer[]): AsyncIterable<string> => pipeline(Readable.from(kept), createInflateRaw(), () => {}).setEncoding("utf8");
