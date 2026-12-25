// A picture made again on the server: upright, and with nothing that a camera wrote in it. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { asItWaits, copiesOf, isBare } from "./image.ts";
import { heldAs } from "./shrink.ts";

const WRITTEN = ["Marca Teste", "Modelo Teste", "2019:08:07 06:05:04", "Exif", "GPS", "ns.adobe.com", "Photoshop"];
/** A picture of `format` that the camera held sideways: red at its left as it is stored, at its top once upright. */
async function shot(format: "jpeg" | "png" | "webp", width = 600, height = 400) {
  const red = await sharp({ create: { width: Math.round(width / 4), height, channels: 3, background: "red" } }).png().toBuffer();
  return sharp({ create: { width, height, channels: 3, background: "blue" } })
    .composite([{ input: red, left: 0, top: 0 }])
    .withExif({ IFD0: { Make: "Marca Teste", Model: "Modelo Teste" }, IFD2: { DateTimeOriginal: "2019:08:07 06:05:04" }, IFD3: { GPSLatitudeRef: "S", GPSLatitude: "1/1 2/1 3/1" } })
    .withMetadata({ orientation: 6 })
    .toFormat(format)
    .toBuffer();
}
const bytesOf = async (b: Blob | null) => Buffer.from(await (b as Blob).arrayBuffer());
async function isClean(bytes: Buffer, width: number, height: number) {
  const m = await sharp(bytes).metadata();
  assert.deepEqual([m.format, m.width, m.height, m.orientation, m.exif, m.xmp, m.iptc, m.icc], ["jpeg", width, height, undefined, undefined, undefined, undefined, undefined]);
  for (const text of WRITTEN) assert.ok(!bytes.includes(text), text);
  const { data, info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
  const at = (x: number, y: number) => [...data.subarray((y * info.width + x) * 3, (y * info.width + x) * 3 + 3)];
  const [top, foot] = [at(info.width >> 1, Math.round(info.height * 0.1)), at(info.width >> 1, Math.round(info.height * 0.9))];
  assert.ok(top[0] > 200 && top[2] < 60 && foot[2] > 200 && foot[0] < 60, `upright: ${top} over ${foot}`);
}

for (const format of ["jpeg", "png", "webp"] as const) {
  test(`${format}: as it waits and as it is kept, no data of the camera, and upright`, async () => {
    const came = await shot(format);
    assert.ok(WRITTEN.some((text) => came.includes(text)), "the one that came has some");
    const waits = await asItWaits(came);
    await isClean(await bytesOf(waits), 400, 600);
    // One that waited before this was so, or that comes from elsewhere, is made again too.
    for (const from of [waits as Blob, new Blob([new Uint8Array(came)])]) {
      const copies = await copiesOf(from, 1600);
      await isClean(await bytesOf(copies?.photo ?? null), 400, 600);
      await isClean(await bytesOf(copies?.thumb ?? null), 213, 320);
    }
  });
}

test("a picture that is nothing else is made once: it goes from place to place as it is, unless it is too large", async () => {
  const waits = await asItWaits(await shot("jpeg"));
  assert.deepEqual(await bytesOf((await copiesOf(waits as Blob, 600))?.photo ?? null), await bytesOf(waits));
  await isClean(await bytesOf((await copiesOf(waits as Blob, 300))?.photo ?? null), 200, 300);
});

test("in the browser: how a WebP was held is read, and taken out, so that nothing but the canvas turns it", async () => {
  const webp = async (orientation: number) => sharp({ create: { width: 30, height: 20, channels: 3, background: "red" } }).withMetadata({ orientation }).webp().toBuffer();
  for (const held of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const bytes = await webp(held);
    assert.deepEqual([heldAs(bytes), (await sharp(bytes).metadata()).orientation, heldAs(bytes)], [held, 1, 1]);
  }
  assert.equal(heldAs(await sharp(await shot("jpeg")).webp().toBuffer()), 1, "one that says nothing");
  assert.equal(heldAs(await shot("jpeg")), 1, "not a WebP");
  assert.doesNotThrow(() => heldAs(Buffer.alloc(3)));
  const cut = await webp(6);
  for (let n = 0; n < cut.length; n++) assert.doesNotThrow(() => heldAs(Buffer.from(cut.subarray(0, n))), `cut at ${n}`);
});

test("what is not a picture alone", async () => {
  const bare = await bytesOf(await asItWaits(await shot("jpeg")));
  const part = (kind: number, text: string) => Buffer.concat([bare.subarray(0, 2), Buffer.from([0xff, kind, 0, text.length + 2]), Buffer.from(text), bare.subarray(2)]);
  assert.equal(isBare(bare), true);
  assert.equal(isBare(await sharp(await shot("png")).jpeg({ progressive: true }).toBuffer()), true);
  for (const [what, bytes] of Object.entries({
    "data of the camera": part(0xe1, "Exif\0\0x"), "a comment": part(0xfe, "x"), "the maker's own part": part(0xe4, "x"), "a preview after its end": Buffer.concat([bare, bare]),
    "cut short": bare.subarray(0, bare.length - 2), "a PNG": await shot("png"), "nothing": Buffer.alloc(0),
  })) assert.equal(isBare(bytes), false, what);
});

test("one that cannot be read is not kept", async () => {
  const came = await shot("jpeg");
  assert.equal(await asItWaits(came.subarray(0, came.length >> 1)), null);
  assert.equal(await copiesOf(new Blob(["nothing"]), 1600), null);
});
