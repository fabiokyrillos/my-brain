import { createHash } from "node:crypto";

/** The id that the same words always give: a row made with it is made once, however many ask for it at the same time. */
export const idFrom = (words: string) => createHash("sha256").update(words).digest("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12}).*$/, "$1-$2-$3-$4-$5");
