import "server-only";
import sharp from "sharp";

/**
 * The only file that uses `sharp`: it makes on the server what the browser makes for the app (src/app/nos/shrink.ts),
 * for a photo that came through WhatsApp. Imported by the WhatsApp door alone, so that no other function carries it.
 */

const LONGEST_SIDE = 1600;
const THUMB_SIDE = 320;

/** Upright, on white, at most `side` on its longest side, as JPEG and without the photo's own data (no GPS position). */
const jpeg = (bytes: Uint8Array, side: number, quality: number) =>
  sharp(bytes, { failOn: "error" })
    .autoOrient()
    .resize({ width: side, height: side, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "white" })
    .jpeg({ quality })
    .toBuffer();
const blob = (bytes: Uint8Array) => new Blob([new Uint8Array(bytes)], { type: "image/jpeg" });

/** The small copy that the lists show; null when the photo cannot be read. */
export async function thumbOf(photo: Blob): Promise<Blob | null> {
  try {
    return blob(await jpeg(new Uint8Array(await photo.arrayBuffer()), THUMB_SIDE, 70));
  } catch {
    return null;
  }
}

/** The photo as it is kept: as it came when it is a JPEG of that size, or else brought to that. Null when it cannot be read. */
export async function readPhoto(bytes: Uint8Array): Promise<Blob | null> {
  try {
    const { format, width, height } = await sharp(bytes).metadata();
    if (format !== "jpeg" || Math.max(width, height) > LONGEST_SIDE) return blob(await jpeg(bytes, LONGEST_SIDE, 80));
    const asItCame = blob(bytes);
    // Read whole now: one that is cut short would be found out only when its visit is told.
    return (await thumbOf(asItCame)) && asItCame;
  } catch {
    return null;
  }
}
