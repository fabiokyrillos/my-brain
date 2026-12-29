"use client";

import type { Changed, Owner } from "@/lib/covers";
import type { Candidate } from "@/lib/wikimedia";
import type { Done } from "@/components/done-line";
import { COVER_THUMB_SIDE, shrink } from "@/lib/shrink";
import { sendCover, settleCover, undoCover } from "./tip-actions";

/** What the page says once a photo was saved or taken away, with its way back; the files of before go when that can no longer be pressed. */
export const coverDone = (text: string, owner: Owner, changed: Changed): Done => ({
  text,
  undo: () => undoCover(owner, changed),
  // With no answer the files stay, with no row that names them.
  over: changed.before.cover_path ? () => void settleCover(owner, changed).catch(() => {}) : undefined,
});

/** Makes the photo and its small copy here, then sends them. What was changed, or a line for the person. */
export async function sendPhoto(owner: Owner, file: Blob, from?: Candidate): Promise<Changed | string> {
  const copies = await shrink(file, { thumbSide: COVER_THUMB_SIDE });
  if (!copies) return "Este navegador não conseguiu ler a foto (talvez no formato HEIC). Escolha em JPEG ou PNG.";
  const form = new FormData();
  form.set("of", owner.of);
  form.set("id", owner.id);
  form.set("photo", copies.photo, "capa.jpg");
  form.set("thumb", copies.thumb, "miniatura.jpg");
  if (from) {
    form.set("credit", from.credit);
    form.set("source", from.source);
  }
  return sendCover(form);
}
