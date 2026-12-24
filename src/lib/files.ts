/** The files of a record: what is kept, and the words. No imports: the tests run it alone. */

export const FILES_PER_ENTRY = 10;
/** The limit of the bucket `entry-files`. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** The longest side of a photo of a record: a prescription must stay readable. */
export const FILE_SIDE = 2400;

/** The two types that are stored: a photo is turned into JPEG by the browser. */
export const PHOTO_TYPE = "image/jpeg";
export const PDF_TYPE = "application/pdf";
export type FileKind = "photo" | "pdf";
export const storedKind = (type: string | null | undefined): FileKind | null => (type === PHOTO_TYPE ? "photo" : type === PDF_TYPE ? "pdf" : null);

/** A PDF begins with these letters, after a few bytes at most, whatever its name says. */
export const startsAsPdf = (bytes: Uint8Array) => String.fromCharCode(...bytes.subarray(0, 1024)).includes("%PDF-");

/** What a chosen file is, by what the device says of it, or by its name when it says nothing; null for what is not kept. */
export function fileKind({ type, name }: { type: string; name: string }): FileKind | null {
  if (type === PDF_TYPE || (!type && /\.pdf$/i.test(name))) return "pdf";
  return type.startsWith("image/") || (!type && /\.(jpe?g|png|webp|heic|heif)$/i.test(name)) ? "photo" : null;
}

const KB = 1024;
const MB = KB * KB;
const decimal = (n: number) => String(n).replace(".", ",");
/** "240 KB", "1,1 MB". What is over the limit is rounded up, so that it never reads as the limit itself. */
export function sizeText(bytes: number) {
  if (bytes < 1000 * KB) return `${Math.max(1, Math.round(bytes / KB))} KB`;
  const round = bytes > MAX_FILE_BYTES ? Math.ceil : Math.round;
  return `${decimal(round((bytes / MB) * 10) / 10)} MB`;
}
/** Under the name of a file. */
export const fileMeta = (f: { mime_type: string | null; size_bytes: number | null }) =>
  [storedKind(f.mime_type) === "pdf" ? "PDF" : "Foto", f.size_bytes && sizeText(f.size_bytes)].filter(Boolean).join(" · ");

export const FILES_HINT = `Fotos e PDF, até ${MAX_FILE_BYTES / MB} MB cada.`;
export const FILES_FULL = `Um registro guarda até ${FILES_PER_ENTRY} anexos.`;
export const wrongFile = (name: string) => `${name} não foi enviado: só fotos e PDF.`;
export const notKept = (name: string) => `Não consegui guardar ${name}. Tente de novo.`;
export const notSent = (name: string) => `${name} não foi enviado. Confira a conexão e tente de novo.`;

const unsent = (n: number) => (n === 1 ? "1 arquivo não foi enviado" : `${n} arquivos não foram enviados`);
/** On the page of a record that was saved while `n` of its files were not. */
export const savedWithout = (n: number) => `Registro salvo, mas ${unsent(n)}. Tente anexar de novo.`;

/** Why a file that is about to be sent is not kept, in words; null when it is. `held`: how many the record has. */
export function fileProblem(file: { name: string; kind: FileKind | null; size: number }, held: number) {
  if (!file.kind) return wrongFile(file.name);
  if (file.size > MAX_FILE_BYTES) return `${file.name} tem ${sizeText(file.size)} e não foi enviado. O limite é ${MAX_FILE_BYTES / MB} MB.`;
  if (!(file.size > 0)) return `${file.name} está vazio e não foi enviado.`;
  return held >= FILES_PER_ENTRY ? FILES_FULL : null;
}

/** Said while the second press on "Excluir" of a record is awaited; nothing for one without files. */
export const goesWith = (files: number) => (files === 0 ? undefined : files === 1 ? "O anexo vai junto e não volta." : `Os ${files} anexos vão junto e não voltam.`);
/** Why "Desfazer" leaves a record alone. */
export const HAS_FILES = "Esse registro tem anexos. Para excluir, abra o registro.";

// What comes through WhatsApp.

const NAME_MAX = 200;
/** The name of a file: the one that WhatsApp gives, in one line, cut by character to what a record keeps; `none`: when it gives none. */
export const sentName = (given: string | null, none = "arquivo.pdf") =>
  Array.from((given ?? "").replace(/[\p{Cc}\s]+/gu, " ").trim()).slice(0, NAME_MAX).join("").trim() || none;
/** What a record made only of a PDF is called: its name without the ending. */
export const titleOfFile = (name: string) => name.replace(/\.pdf$/i, "").trim() || name;

export const ONLY_FILES = "Só consigo guardar fotos e PDF.";
export const FILE_LOST = "Não consegui guardar o arquivo. Mande de novo.";
/** The same, when it was of a record that was saved. */
export const SAVED_WITHOUT_IT = `${FILE_LOST} O registro foi salvo sem ele.`;

/** Why what was sent as a file is not kept as a PDF, in words; null when it is. `type`: what the message says it is. */
export function pdfProblem(bytes: Uint8Array, { name, type }: { name: string; type: string | null }) {
  if (bytes.length === 0 && storedKind(type) === "pdf") return FILE_LOST;
  return startsAsPdf(bytes) ? fileProblem({ name, kind: "pdf", size: bytes.length }, 0) : ONLY_FILES;
}

/** What the assistant says of the files that a record just got. */
export const withFiles = (n: number) => (n === 1 ? "com 1 arquivo" : `com ${n} arquivos`);
/** The same as a sentence, for an answer that left it out. */
export const heldFiles = (n: number) => `O registro ficou ${withFiles(n)}.`;
/** Of the files that a record had no room for. */
export const filesOver = (n: number) => `${FILES_FULL} ${unsent(n)}.`;
/** A PDF that is a record of its own. */
export const keptAlone = (name: string) => `Guardei “${name}” em Registros, só para você. Para dar um nome melhor ou uma data de vencimento, abra o registro no app.`;
