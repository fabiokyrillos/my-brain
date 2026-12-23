/** Makes a photo small in the browser, before it is sent. */

const LONGEST_SIDE = 1600;
/** The longest side of a small copy: of a photo, and of the cover of a city, which its card shows larger. */
const THUMB_SIDE = 320;
export const COVER_THUMB_SIDE = 480;
/** What a shrunk photo may weigh: the request that carries it is limited to 2 MB (next.config.ts). */
const MAX_BYTES = 1_500_000;

/** Draws the picture on a canvas with that longest side, on white, which shows behind a transparent image. */
function draw(source: CanvasImageSource, width: number, height: number, side: number) {
  const scale = Math.min(1, side / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  pen.imageSmoothingQuality = "high";
  pen.fillStyle = "white";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(source, 0, 0, canvas.width, canvas.height);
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
  const address = URL.createObjectURL(file);
  try {
    // Drawn from an <img>, a photo comes out the way it was taken; the new file keeps nothing else (no GPS position).
    const image = new Image();
    image.src = address;
    await image.decode();
    const large = draw(image, image.naturalWidth, image.naturalHeight, side);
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
