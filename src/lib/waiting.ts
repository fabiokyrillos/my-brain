/** The photos and files that come through WhatsApp: what each is, where it goes, what is kept, and the words. The tests run it alone. */

import { fileProblem, pdfProblem, sentName, startsAsPdf } from "./files.ts";

export const PHOTOS_PER_VISIT = 10;
/** The limit of the bucket `place-photos`. */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** A photo that is in the member's folder of `inbox/`: its name there, and when it came. */
export type Waiting = { name: string; at: number };

const MINUTE = 60_000;
/** For how long a visit is the one that a photo sent on its own belongs to, and a photo the one of a visit just told. */
export const RECENT = 10 * MINUTE;
/** For how long a photo waits for its visit; then the reminders' route removes it. */
export const WAITS_FOR = 24 * 60 * MINUTE;

// Where a file goes.

/**
 * What the message it came with became. `visit`: its caption told a visit, and the photo is of it; `record`: the first
 * record that the message saved, or null; `unread`: the model did not answer, so nobody read the caption, and a record is
 * only the note that keeps it.
 */
export type Became = { is: "photo" | "pdf"; visit: boolean; record: string | null; unread?: boolean };
export type Goes = { to: "visit" } | { to: "record"; id: string } | { to: "own" } | { to: "waits" };

/** Where a file goes: with what its message became. The one rule, for a photo and for a PDF: the first line that applies. */
export function whereTo({ is, visit, record, unread = false }: Became): Goes {
  if (is === "photo" && visit) return { to: "visit" };
  // A caption that nobody read may tell a visit: the photo waits, and the person says it again.
  if (record && !(is === "photo" && unread)) return { to: "record", id: record };
  // A PDF is a record of its own and never waits; a photo joins the visit just told, or waits.
  return { to: is === "pdf" ? "own" : "waits" };
}

// What is kept.

/** The names that a HEIC, a HEIF or an AVIF gives itself after "ftyp", where a video has others. */
const HEIF = ["heic", "heix", "heim", "heis", "hevc", "hevx", "hevm", "hevs", "mif1", "msf1", "avif", "avis"];

/** What picture the bytes are, by how they begin: one that is kept, `other` for one that is not opened here (HEIC, HEIF, AVIF, GIF, TIFF, BMP), null for no picture. */
export function pictureKind(bytes: Uint8Array): "jpeg" | "png" | "webp" | "other" | null {
  const starts = (at: number, ...values: number[]) => values.every((v, i) => bytes[at + i] === v);
  const says = (at: number, text: string) => starts(at, ...Array.from(text, (c) => c.charCodeAt(0)));
  if (starts(0, 0xff, 0xd8, 0xff)) return "jpeg";
  if (starts(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  if (says(0, "RIFF") && says(8, "WEBP")) return "webp";
  const other =
    (says(4, "ftyp") && HEIF.some((name) => says(8, name))) || says(0, "GIF8") || says(0, "II*\0") || says(0, "MM\0*") ||
    (says(0, "BM") && starts(6, 0, 0, 0, 0)); // "BM" alone may begin a text
  return other ? "other" : null;
}

const NOT_A_PHOTO = "Não consegui guardar essa foto. Mande como foto, não como arquivo.";
const NOT_OPENED = "Não consigo abrir esse tipo de imagem. Mande como foto, não como arquivo.";
export const DID_NOT_COME = "Essa foto não chegou inteira. Pode mandar de novo?";
const TOO_BIG = "Essa foto é grande demais para eu guardar (o limite é 5 MB).";

/** What a message brought: from here on, nothing says whether a photo was sent as one or as a file. */
export type Came = { is: "photo"; type: string } | { is: "pdf"; name: string } | { refused: string };

/**
 * What the bytes are, whatever the message says, or why they are not kept, in words. `file`: what the message says of what
 * was sent as a file, which WhatsApp does not shrink and so may weigh what a file of a record may; null for a photo.
 */
export function whatCame(bytes: Uint8Array, file: { name: string | null; type: string | null } | null): Came {
  const picture = pictureKind(bytes);
  if (picture === "other") return { refused: NOT_OPENED };
  if (picture) {
    const problem = file ? fileProblem({ name: sentName(file.name, "O arquivo"), kind: "photo", size: bytes.length }, 0) : bytes.length > MAX_PHOTO_BYTES ? TOO_BIG : null;
    return problem ? { refused: problem } : { is: "photo", type: `image/${picture}` };
  }
  if (file && (startsAsPdf(bytes) || !file.type?.startsWith("image/"))) {
    const name = sentName(file.name);
    const problem = pdfProblem(bytes, { name, type: file.type });
    return problem ? { refused: problem } : { is: "pdf", name };
  }
  return { refused: bytes.length === 0 ? DID_NOT_COME : NOT_A_PHOTO };
}

// The words.

/** What stands for a photo in the text that the model reads, and in a message that is only a photo. */
export const PHOTO_LINE = "[Enviou uma foto]";
/** The same for a PDF. */
export const PDF_LINE = "[Enviou um PDF]";
export const VISIT_IS_FULL = `Essa visita já tem ${PHOTOS_PER_VISIT} fotos.`;
export const withPhotos = (count: number) => (count === 1 ? "com 1 foto" : `com ${count} fotos`);
const UNTIL = "Ela fica esperando até amanhã.";
export const WHICH_PLACE = `Guardei a foto. De qual lugar ela é? Ou diga o que ela é, que eu guardo em Registros. ${UNTIL}`;
/** After an answer that is a question already, about the visit or the record that the caption tells. */
export const KEPT_MEANWHILE = `Guardei a foto: ela vai junto quando eu registrar. ${UNTIL}`;
/** `count`: how many the visit has now. */
export const oneMore = (place: string, count: number) => `Mais uma foto na visita ao ${place} (${count}).`;
/** `count`: how many files the record has now. */
export const oneMoreFile = (title: string, count: number) => `Mais uma foto no registro “${title}” (${count}).`;

// Which photos, and which visit.

/**
 * The photos that a visit takes. One told in the caption of a photo (`own`) takes that photo and those of the last ten
 * minutes; one told in words alone takes every photo that is waiting.
 */
export const photosFor = (waiting: Waiting[], own: string | null, now: number) => (own ? waiting.filter((w) => w.name === own || now - w.at < RECENT) : waiting);

/**
 * The photos that a record takes. One stated in the caption of a photo (`own`) takes that photo and its run, as a visit
 * does, but not one that has a caption of its own (`captioned`); one stated in words takes what is waiting, and only when
 * the person says that it is of the record (`said`).
 */
export function photosForRecord(waiting: Waiting[], { own, said, captioned, now }: { own: string | null; said: boolean; captioned: { has(name: string): boolean }; now: number }) {
  if (!own) return said ? waiting : [];
  return photosFor(waiting, own, now).filter((w) => w.name === own || !captioned.has(w.name));
}

/** The first photo of a run: those that came with less than ten minutes between one and the next, up to `photo`. */
export function runOf(photo: Waiting, waiting: Waiting[]) {
  const before = waiting.filter((w) => w.at < photo.at || (w.at === photo.at && w.name < photo.name)).sort((a, b) => b.at - a.at || b.name.localeCompare(a.name));
  let first = photo;
  for (const w of before) {
    if (first.at - w.at >= RECENT) break;
    first = w;
  }
  return first.name;
}

/** The key that makes the question of a run be asked once, whichever of its messages comes first. */
export const askedOnce = (run: string) => `wa:which-place:${run}`;

type Said = { role: string; content: string; external_id: string | null };
/**
 * What was said, newest first, without the photos sent alone after the message `own` and what was asked about them: the
 * photos of an album come at once, and the message being answered must stay the last one that the model reads.
 */
export function upTo<M extends Said>(newestFirst: M[], own: string): M[] {
  const at = newestFirst.findIndex((m) => m.external_id === own);
  return newestFirst.filter((m, i) => i >= at || (m.role === "user" ? m.content !== PHOTO_LINE : m.external_id === null));
}

/** `ask`: of which place the photo is, once for each `run`. */
export type Step = { do: "join"; visit: string } | { do: "join"; record: string } | { do: "wait" } | { do: "ask"; run: string };
type Told = { id: string; at: number };

/**
 * What to do with a photo sent on its own. `visits`: those the member recorded through WhatsApp that have a photo;
 * `records`: those stated in the caption of a photo, which is the caption of its whole run;
 * `waiting`: what is in the inbox, this photo included; `again`: whether there is another look to come, since the photos of
 * an album arrive in any order and the visit may still be on its way.
 */
export function pairPhoto({ photo, visits, records = [], waiting, again }: { photo: Waiting; visits: Told[]; records?: Told[]; waiting: Waiting[]; again: boolean }): Step {
  const told = [...visits.map((v) => ({ at: v.at, step: { do: "join", visit: v.id } as const })), ...records.map((r) => ({ at: r.at, step: { do: "join", record: r.id } as const }))];
  const near = told.filter((t) => Math.abs(photo.at - t.at) < RECENT).sort((a, b) => b.at - a.at);
  if (near[0]) return near[0].step;
  return again ? { do: "wait" } : { do: "ask", run: runOf(photo, waiting) };
}
