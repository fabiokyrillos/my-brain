import { Readable, pipeline } from "node:stream";
import { crc32, createDeflateRaw, createInflateRaw } from "node:zlib";

// A ZIP written by hand as it is sent, with no dependency: nothing of it is kept but the list of its files, which goes at
// its end. The size of a text is known only when it is all written, so it comes after it. Tested in zip.test.ts.

/** A text, packed as it is written. `kept`: takes what it became, for who reads it again (`unpacked`). */
type TextFile = { name: string; text: Iterable<string> | AsyncIterable<string>; kept?: Buffer[] };
/** A file of the ZIP: a text, or the bytes of one that goes as it is. */
export type ZipFile = TextFile | { name: string; bytes: Uint8Array };

/** Its name is in UTF-8 (bit 11). */
const NAMED = 0x0800;
/** Also, its size comes after it (bit 3). */
const FLAGS = NAMED | 0x0008;
const [STORED, DEFLATED] = [0, 8];
/** Made on Unix, a file that its owner writes and all read: of a file made elsewhere `unzip` reads the accents of its name wrong. */
const UNIX = { by: (3 << 8) | 20, mode: (0o100644 << 16) >>> 0 };
const VERSION = 20;
/** Above these a ZIP is written in another way. Neither is reached in the time that the host lets an answer take. */
const MOST = 0xffffffff;
const MOST_FILES = 0xfffe;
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
export async function* zip(files: Iterable<ZipFile> | AsyncIterable<ZipFile>, day: string, time: string): AsyncGenerator<Uint8Array> {
  const [year, month, date] = day.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const made: [number, 2][] = [
    [(hour << 11) | (minute << 5), 2],
    [((year - 1980) << 9) | (month << 5) | date, 2],
  ];
  const list: Buffer[] = [];
  let at = 0;
  const listed = (name: Buffer, start: number, how: { flags: number; method: number; crc: number; packed: number; size: number }) => {
    if (at > MOST || how.size > MOST || list.length === MOST_FILES) throw new Error("too large for a ZIP");
    const { flags, method, crc, packed, size } = how;
    const { by, mode } = method === STORED ? UNIX : { by: VERSION, mode: 0 };
    list.push(Buffer.concat([record(0x02014b50, [by, 2], [VERSION, 2], [flags, 2], [method, 2], ...made, [crc, 4], [packed, 4], [size, 4], [name.length, 2], [0, 2], [0, 2], [0, 2], [0, 2], [mode, 4], [start, 4]), name]));
  };

  for await (const file of files) {
    const name = Buffer.from(file.name);
    const start = at;
    if ("bytes" in file) {
      const { bytes } = file;
      const how = { flags: NAMED, method: STORED, crc: crc32(bytes), packed: bytes.length, size: bytes.length };
      const head = Buffer.concat([record(0x04034b50, [VERSION, 2], [NAMED, 2], [STORED, 2], ...made, [how.crc, 4], [how.packed, 4], [how.size, 4], [name.length, 2], [0, 2]), name]);
      yield head;
      if (bytes.length > 0) yield bytes;
      at += head.length + bytes.length;
      listed(name, start, how);
      continue;
    }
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
    listed(name, start, { flags: FLAGS, method: DEFLATED, crc, packed, size });
  }

  const all = Buffer.concat(list);
  yield Buffer.concat([all, record(0x06054b50, [0, 2], [0, 2], [list.length, 2], [list.length, 2], [all.length, 4], [at, 4], [0, 2])]);
}

/** Small texts put together, so that each is not packed by itself. */
async function* pieces(texts: TextFile["text"]) {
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
