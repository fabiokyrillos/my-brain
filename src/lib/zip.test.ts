// The ZIP of "Exportar meus dados", read back by a reader of this file. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { inflateRawSync } from "node:zlib";
import { type ZipFile, unpacked, zip } from "./zip.ts";

const packed = async (files: ZipFile[]) => Buffer.concat(await Array.fromAsync(zip(files, "2031-05-17", "22:41")));

/** The checksum worked out bit by bit, as the format defines it. */
function crcOf(bytes: Buffer) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** From the end, as a program that opens one does: the list, then each file where the list says, checked against it. */
function opened(file: Buffer) {
  const end = file.length - 22;
  assert.equal(file.readUInt32LE(end), 0x06054b50, "the end is where it must be");
  const [count, size, start] = [file.readUInt16LE(end + 10), file.readUInt32LE(end + 12), file.readUInt32LE(end + 16)];
  assert.equal(start + size, end, "the list ends where the end begins");
  const found: { name: string; text: string; made: string; bytes: Buffer }[] = [];
  let at = start;
  for (let i = 0; i < count; i++) {
    assert.equal(file.readUInt32LE(at), 0x02014b50);
    const [time, day, crc, small, large, nameSize, local] = [file.readUInt16LE(at + 12), file.readUInt16LE(at + 14), file.readUInt32LE(at + 16), file.readUInt32LE(at + 20), file.readUInt32LE(at + 24), file.readUInt16LE(at + 28), file.readUInt32LE(at + 42)];
    const name = file.toString("utf8", at + 46, at + 46 + nameSize);
    assert.equal(file.readUInt32LE(local), 0x04034b50);
    assert.equal(file.toString("utf8", local + 30, local + 30 + file.readUInt16LE(local + 26)), name);
    const from = local + 30 + nameSize;
    const [flags, method] = [file.readUInt16LE(at + 8), file.readUInt16LE(at + 10)];
    assert.deepEqual([file.readUInt16LE(local + 6), file.readUInt16LE(local + 8)], [flags, method]);
    assert.ok(flags & 0x0800, "the name is in UTF-8");
    const bytes = method === 0 ? file.subarray(from, from + small) : inflateRawSync(file.subarray(from, from + small));
    assert.equal(bytes.length, large);
    assert.equal(crcOf(bytes), crc);
    // One kept as it is says its size before it, so that a program that reads in order knows where it ends.
    if (method === 0) assert.deepEqual([file[at + 5], file.readUInt32LE(at + 38) >>> 16], [3, 0o100644], "made on Unix, or unzip reads its name wrong");
    if (method === 0) assert.deepEqual([flags & 8, small, ...[14, 18, 22].map((n) => file.readUInt32LE(local + n))], [0, large, crc, small, large]);
    else assert.deepEqual([0, 4, 8, 12].map((n) => file.readUInt32LE(from + small + n)), [0x08074b50, crc, small, large], "what comes after a file says the same");
    found.push({ name, bytes, text: bytes.toString("utf8"), made: `${(day >> 9) + 1980}-${(day >> 5) & 15}-${day & 31} ${time >> 11}:${(time >> 5) & 63}` });
    at += 46 + nameSize;
  }
  assert.equal(at, end);
  return found;
}

test("three small files, read back with their checksums", async () => {
  const files = [
    { name: "um.txt", text: ["olá, ", "mundo 🌱"] },
    { name: "pasta/dois.csv", text: ["a;b\r\n"] },
    { name: "vazio.txt", text: [] },
  ];
  assert.deepEqual(
    opened(await packed(files)).map(({ name, text, made }) => ({ name, text, made })),
    files.map((f) => ({ name: f.name, text: f.text.join(""), made: "2031-5-17 22:41" })),
  );
  assert.deepEqual(opened(await packed([])), []);
});

test("three files kept as they are, among texts, read back with their checksums", async () => {
  const files = [
    { name: "fotos/uma foto ção 🌱.jpg", bytes: randomBytes(70_000) },
    { name: "fotos/vazia.jpg", bytes: Buffer.alloc(0) },
    { name: `fotos/${"n".repeat(180)}.pdf`, bytes: Buffer.from("PK\x05\x06 não é o fim") },
  ];
  const back = opened(await packed([files[0], { name: "a.txt", text: ["a"] }, files[1], files[2], { name: "b.txt", text: ["b"] }]));
  assert.deepEqual(back.map((f) => f.name), [files[0].name, "a.txt", files[1].name, files[2].name, "b.txt"]);
  for (const file of files) assert.ok(back.find((f) => f.name === file.name)!.bytes.equals(file.bytes));
});

test("a large file is written in pieces, and what is kept of it is read again", async () => {
  const text = Array.from({ length: 30_000 }, (_, i) => `linha ${i} é ${(i * 7919) % 10_007}\n`);
  const kept: Buffer[] = [];
  const [file] = opened(await packed([{ name: "grande.txt", text, kept }]));
  assert.equal(file.text, text.join(""));
  assert.ok(kept.length > 1);
  assert.equal((await Array.fromAsync(unpacked(kept))).join(""), text.join(""));
});

test("what goes wrong in a text reaches who reads the ZIP, and leaving it early ends the text", async () => {
  const broken = async function* () {
    yield "a";
    throw new Error("broken");
  };
  await assert.rejects(packed([{ name: "a", text: broken() }]), /broken/);

  let ended = false;
  const endless = async function* () {
    try {
      for (let i = 0; ; i++) yield `${i} ${Math.sin(i)}\n`.repeat(100);
    } finally {
      ended = true;
    }
  };
  let chunks = 0;
  for await (const chunk of zip([{ name: "a", text: endless() }], "2031-05-17", "22:41")) if (chunk.length > 0 && ++chunks === 3) break;
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.ok(ended);
});
