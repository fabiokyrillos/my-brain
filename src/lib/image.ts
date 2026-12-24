import "server-only";
import sharp from "sharp";
import { FILE_SIDE } from "@/lib/files";
import type { Copies } from "@/lib/photos";
import { MAX_PHOTO_BYTES } from "@/lib/waiting";

/**
 * The only file that uses `sharp`: it makes on the server what the browser makes for the app (src/lib/shrink.ts),
 * for a photo that came through WhatsApp. Imported by the WhatsApp door alone, so that no other function carries it.
 */

const THUMB_SIDE = 320;

/** Upright, on white, at most `side` on its longest side, as JPEG and without the photo's own data (no GPS position). */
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
 * The photo as it is kept where it goes, and the small copy that the lists show: as it came when it is a JPEG of at most
 * `side` on its longest side, or else brought to that. Null when it cannot be read.
 */
export async function copiesOf(photo: Blob, side: number): Promise<Copies | null> {
  try {
    const bytes = new Uint8Array(await photo.arrayBuffer());
    const { format, width, height } = await sharp(bytes).metadata();
    const large = format === "jpeg" && Math.max(width, height) <= side ? bytes : await jpeg(bytes, side, 80);
    return { photo: blob(large), thumb: blob(await thumb(large)) };
  } catch {
    return null;
  }
}

/**
 * The photo as it waits for where it goes: as it came, or, when it is heavier than the place where it waits takes, as large
 * as a record keeps it. Null when it cannot be read to its end: one that is cut short would be found out only when its
 * visit is told.
 */
export async function asItWaits(bytes: Uint8Array, type: string): Promise<Blob | null> {
  try {
    if (bytes.length > MAX_PHOTO_BYTES) return blob(await jpeg(bytes, FILE_SIDE, 80));
    await thumb(bytes);
    return new Blob([new Uint8Array(bytes)], { type });
  } catch {
    return null;
  }
}
