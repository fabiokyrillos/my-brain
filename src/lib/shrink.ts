/** Makes a photo small in the browser, before it is sent. */

const LONGEST_SIDE = 1600;
/** The longest side of a small copy: of a photo, and of the cover of a city, which its card shows larger. */
const THUMB_SIDE = 320;
export const COVER_THUMB_SIDE = 480;
/** What a shrunk photo may weigh: the request that carries it is limited to 2 MB (next.config.ts). */
const MAX_BYTES = 1_500_000;

/**
 * How a WebP says that it was held (1, upright, to 8: the numbers of EXIF), and that word made 1 in `bytes`. Chromium
 * does not listen to it, as it does in a JPEG or a PNG, and another browser may: so none is left to, and `draw` turns it.
 */
export function heldAs(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const word = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (word(0) !== "RIFF" || word(8) !== "WEBP") return 1;
  for (let at = 12; at + 8 <= bytes.length; at += 8 + view.getUint32(at + 4, true) + (view.getUint32(at + 4, true) % 2)) {
    if (word(at) !== "EXIF") continue;
    const start = at + 8 + (word(at + 8) === "Exif" ? 6 : 0);
    const little = word(start).startsWith("II");
    if (start + 8 > bytes.length) return 1;
    const list = start + view.getUint32(start + 4, little);
    const count = list + 2 <= bytes.length ? view.getUint16(list, little) : 0;
    for (let row = list + 2; row < list + 2 + count * 12 && row + 12 <= bytes.length; row += 12) {
      if (view.getUint16(row, little) !== 0x112) continue;
      const held = view.getUint16(row + 8, little);
      view.setUint16(row + 8, 1, little);
      return held >= 1 && held <= 8 ? held : 1;
    }
    return 1;
  }
  return 1;
}

/** Draws the picture on a canvas with that longest side, on white, which shows behind a transparent image; turned upright when it was `held` another way. */
function draw(source: CanvasImageSource, width: number, height: number, side: number, held = 1) {
  const scale = Math.min(1, side / Math.max(width, height));
  const canvas = document.createElement("canvas");
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  [canvas.width, canvas.height] = held > 4 ? [h, w] : [w, h];
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  pen.imageSmoothingQuality = "high";
  pen.fillStyle = "white";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  const turn: Record<number, [number, number, number, number, number, number]> = {
    2: [-1, 0, 0, 1, w, 0],
    3: [-1, 0, 0, -1, w, h],
    4: [1, 0, 0, -1, 0, h],
    5: [0, 1, 1, 0, 0, 0],
    6: [0, 1, -1, 0, h, 0],
    7: [0, -1, -1, 0, h, w],
    8: [0, -1, 1, 0, 0, w],
  };
  if (turn[held]) pen.setTransform(...turn[held]);
  pen.drawImage(source, 0, 0, w, h);
  return canvas;
}
const jpeg = (canvas: HTMLCanvasElement, quality: number) => new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));

/** The original of an old photo, from its link; null when it does not come. */
export async function download(url: string): Promise<Blob | null> {
  const res = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", signal: AbortSignal.timeout(120_000) }).catch(() => null);
  return res?.ok ? res.blob().catch(() => null) : null;
}

export type Copies = { photo: Blob; thumb: Blob };

/**
 * The photo at 1600 px on its longest side (or at `side`) and a thumbnail at 320 px (or at `thumbSide`), upright, as JPEG;
 * null when this browser cannot read the file. `most`: what the photo may weigh, when it does not go through the app's server.
 */
export async function shrink(file: Blob, { side = LONGEST_SIDE, thumbSide = THUMB_SIDE, most = MAX_BYTES }: { side?: number; thumbSide?: number; most?: number } = {}): Promise<Copies | null> {
  let address = "";
  try {
    let held = 1;
    if ((await file.slice(8, 12).text()) === "WEBP") {
      const bytes = new Uint8Array(await file.arrayBuffer());
      held = heldAs(bytes);
      file = new Blob([bytes], { type: "image/webp" });
    }
    address = URL.createObjectURL(file);
    // Drawn from an <img>, a photo comes out the way it was taken; the new file keeps nothing else (no GPS position).
    const image = new Image();
    image.src = address;
    await image.decode();
    const large = draw(image, image.naturalWidth, image.naturalHeight, side, held);
    const small = large && draw(large, large.width, large.height, thumbSide);
    const thumb = small && (await jpeg(small, 0.7));
    if (!thumb) return null;
    for (const quality of [0.8, 0.6, 0.4]) {
      const photo = await jpeg(large, quality);
      if (photo && photo.size <= most) return { photo, thumb };
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(address);
  }
}
