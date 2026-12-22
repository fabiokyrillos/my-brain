/** The photos that come through WhatsApp: what is kept, and the words. No imports: the tests run it alone. */

export const PHOTOS_PER_VISIT = 10;
/** The limit of the bucket `place-photos`. */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** A photo that is in the member's folder of `inbox/`: its name there, and when it came. */
export type Waiting = { name: string; at: number };

const MINUTE = 60_000;
/** For how long a visit is the one that a photo sent on its own belongs to, and a photo the one of a visit just told. */
export const RECENT = 10 * MINUTE;

// What is kept.

/** What the bytes are, by how they begin; null for anything that is not kept. */
export function pictureKind(bytes: Uint8Array): "jpeg" | "png" | "webp" | null {
  const starts = (at: number, ...values: number[]) => values.every((v, i) => bytes[at + i] === v);
  if (starts(0, 0xff, 0xd8, 0xff)) return "jpeg";
  if (starts(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  return starts(0, 0x52, 0x49, 0x46, 0x46) && starts(8, 0x57, 0x45, 0x42, 0x50) ? "webp" : null;
}

export const NOT_A_PHOTO = "Não consegui guardar essa foto. Mande como foto, não como arquivo.";
const DID_NOT_COME = "Essa foto não chegou inteira. Pode mandar de novo?";
const TOO_BIG = "Essa foto é grande demais para eu guardar (o limite é 5 MB).";

/** Why a photo cannot be kept, in words; null when it can. */
export function photoProblem(bytes: Uint8Array, document: boolean) {
  if (document) return NOT_A_PHOTO;
  if (bytes.length === 0) return DID_NOT_COME;
  if (bytes.length > MAX_PHOTO_BYTES) return TOO_BIG;
  return pictureKind(bytes) ? null : NOT_A_PHOTO;
}

// The words.

/** What stands for a photo in the text that the model reads, and in a message that is only a photo. */
export const PHOTO_LINE = "[Enviou uma foto]";
export const VISIT_IS_FULL = `Essa visita já tem ${PHOTOS_PER_VISIT} fotos.`;
export const withPhotos = (count: number) => (count === 1 ? "com 1 foto" : `com ${count} fotos`);
export const SAY_THE_PLACE = "De qual lugar é essa foto? Mande de novo com o nome do lugar na legenda.";
/** `count`: how many the visit has now. */
export const oneMore = (place: string, count: number) => `Mais uma foto na visita ao ${place} (${count}).`;

// Which photos, and which visit.

/** The photos that a visit takes: `own`, the one its message came with, and those of the last ten minutes. */
export const photosFor = (waiting: Waiting[], own: string | null, now: number) => waiting.filter((w) => w.name === own || now - w.at < RECENT);
