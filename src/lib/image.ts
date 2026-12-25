import sharp from "sharp";
import { FILE_SIDE } from "./files.ts";
import type { Copies } from "./photos";

/**
 * The only file that uses `sharp`: it makes on the server what the browser makes for the app (src/lib/shrink.ts),
 * for a photo that came through WhatsApp. Imported by the WhatsApp door alone, so that no other function carries it.
 */

const THUMB_SIDE = 320;

/** Upright, on white, at most `side` on its longest side, as JPEG and with nothing that the camera wrote (place, device, date, preview). */
const jpeg = (bytes: Uint8Array, side: number, quality: number) =>
  sharp(bytes, { failOn: "error" })
    .autoOrient()
    .resize({ width: side, height: side, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "white" })
    .jpeg({ quality })
    .toBuffer();
const thumb = (bytes: Uint8Array) => jpeg(bytes, THUMB_SIDE, 70);
const blob = (bytes: Uint8Array) => new Blob([new Uint8Array(bytes)], { type: "image/jpeg" });

/**
 * Whether a JPEG is a picture and nothing else, as `jpeg` makes one: no part of it is one where a camera or a program
 * writes, and nothing comes after its end. Only such a one is kept without being made again, or it would lose a little
 * each time that it goes from one place to another.
 */
export function isBare(bytes: Uint8Array) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
  for (let at = 2; bytes[at] === 0xff; ) {
    const [kind, length] = [bytes[at + 1], bytes[at + 2] * 256 + bytes[at + 3]];
    // JFIF with no small picture in it.
    const known = kind === 0xe0 ? length === 16 : kind === 0xdb || kind === 0xc4 || kind === 0xdd || kind === 0xc0 || kind === 0xc2 || kind === 0xda;
    if (!known) return false;
    at += 2 + length;
    if (kind !== 0xda) continue;
    // The picture itself, up to the next part: in it, 0xff is followed by 0 or by a restart.
    while (at < bytes.length && !(bytes[at] === 0xff && bytes[at + 1] !== 0 && !(bytes[at + 1] >= 0xd0 && bytes[at + 1] <= 0xd7))) at++;
    if (bytes[at + 1] === 0xd9) return at + 2 === bytes.length;
  }
  return false;
}

/**
 * The photo as it is kept where it goes, and the small copy that the lists show: at most `side` on its longest side, and
 * made again unless it already is just that. Null when it cannot be read.
 */
export async function copiesOf(photo: Blob, side: number): Promise<Copies | null> {
  try {
    const bytes = new Uint8Array(await photo.arrayBuffer());
    const { width, height } = await sharp(bytes).metadata();
    const large = isBare(bytes) && Math.max(width, height) <= side ? bytes : await jpeg(bytes, side, 80);
    return { photo: blob(large), thumb: blob(await thumb(large)) };
  } catch {
    return null;
  }
}

/**
 * The photo as it waits for where it goes: made again as large as a record keeps it, since it is stored there too. Null
 * when it cannot be read to its end: one that is cut short would be found out only when its visit is told.
 */
export async function asItWaits(bytes: Uint8Array): Promise<Blob | null> {
  try {
    return blob(await jpeg(bytes, FILE_SIDE, 80));
  } catch {
    return null;
  }
}
