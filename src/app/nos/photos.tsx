"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/confirm-button";
import { Field, inputClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { editCaption, removePhoto, sendPhoto } from "./actions";
import { quiet, save } from "./styles";

type Photo = { id: string; caption: string | null; url: string | null };

const MAX_PHOTOS = 10;
const LONGEST_SIDE = 1600;
/** What a shrunk photo may weigh: the request that carries it is limited to 2 MB (next.config.ts). */
const MAX_BYTES = 1_500_000;

/** The photo at 1600 px on its longest side, upright, as JPEG; null when this browser cannot read the file. */
async function shrink(file: File): Promise<Blob | null> {
  const address = URL.createObjectURL(file);
  try {
    // Drawn from an <img>, a photo comes out the way it was taken; the new file keeps nothing else (no GPS position).
    const image = new Image();
    image.src = address;
    await image.decode();
    const scale = Math.min(1, LONGEST_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const pen = canvas.getContext("2d");
    if (!pen) return null;
    pen.fillStyle = "white"; // behind a transparent image
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.8, 0.6, 0.4]) {
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
      if (blob && blob.size <= MAX_BYTES) return blob;
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(address);
  }
}

/** The photos of a visit: squares that open large, and "Adicionar fotos". */
export function Photos({ visitId, photos }: { visitId: string; photos: Photo[] }) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const current = photos.find((p) => p.id === open);
  const room = MAX_PHOTOS - photos.length;

  async function send(files: File[]) {
    const chosen = files.slice(0, room);
    let unreadable = 0;
    const problems = new Set<string>();
    setNotice(null);
    for (const [i, file] of chosen.entries()) {
      setSending(chosen.length === 1 ? "Enviando a foto…" : `Enviando ${i + 1} de ${chosen.length}…`);
      const small = await shrink(file);
      if (!small) {
        unreadable++;
        continue;
      }
      const form = new FormData();
      form.set("visit_id", visitId);
      form.set("photo", small, "foto.jpg");
      const problem = await sendPhoto(form).catch(() => "Uma foto não foi enviada. Confira a conexão e tente de novo.");
      if (problem) problems.add(problem);
    }
    setSending(null);
    if (unreadable > 0) {
      problems.add(
        unreadable === 1
          ? "Este navegador não conseguiu ler uma foto (talvez no formato HEIC), e ela não foi enviada. Escolha em JPEG ou PNG."
          : `Este navegador não conseguiu ler ${unreadable} fotos (talvez no formato HEIC), e elas não foram enviadas. Escolha em JPEG ou PNG.`,
      );
    }
    if (files.length > room) problems.add(`São no máximo ${MAX_PHOTOS} fotos por visita: ${files.length - room === 1 ? "1 ficou" : `${files.length - room} ficaram`} de fora.`);
    setNotice([...problems].join(" ") || null);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2 pt-1">
      {photos.length > 0 ? (
        <ul className="grid grid-cols-4 gap-1">
          {photos.map((p, i) => (
            <li key={p.id}>
              <button type="button" onClick={() => setOpen(p.id)} aria-label={`Abrir a foto ${i + 1}${p.caption ? `: ${p.caption}` : ""}`} className="block aspect-square w-full overflow-hidden rounded-md bg-neutral-100 text-xs text-neutral-500">
                {/* Not next/image: its optimizer would keep a public copy of a private photo. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.url ? <img src={p.url} alt="" loading="lazy" className="size-full object-cover" /> : "indisponível"}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {room > 0 ? (
        <label className={`${quiet} self-start focus-within:outline-2 ${sending ? "opacity-60" : "cursor-pointer"}`}>
          {sending ?? "Adicionar fotos"}
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={sending !== null}
            className="sr-only"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              if (files.length > 0) void send(files);
            }}
          />
        </label>
      ) : null}
      {notice ? (
        <p role="status" className="text-amber-800">
          {notice}
        </p>
      ) : null}
      {current ? <LargePhoto key={current.id} photo={current} close={() => setOpen(null)} /> : null}
    </div>
  );
}

function LargePhoto({ photo, close }: { photo: Photo; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog ref={dialog} onClose={close} aria-label="Foto da visita" className="m-auto max-h-dvh w-full max-w-md rounded-lg bg-white p-3 backdrop:bg-black/70">
      <div className="flex flex-col gap-3">
        <button type="button" onClick={() => dialog.current?.close()} className={`${quiet} self-end`}>
          Fechar
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo.url ? <img src={photo.url} alt={photo.caption ?? "Foto da visita"} className="max-h-[70dvh] w-full object-contain" /> : <p>Não consegui abrir essa foto.</p>}
        {photo.caption ? <p className="wrap-anywhere">{photo.caption}</p> : null}
        <NoticeForm action={editCaption} keep className="flex flex-col gap-2">
          <input type="hidden" name="id" value={photo.id} />
          <Field label="Legenda">
            <input key={photo.caption} name="caption" defaultValue={photo.caption ?? ""} maxLength={300} className={inputClass} />
          </Field>
          <SubmitButton className={save}>Salvar</SubmitButton>
        </NoticeForm>
        <form action={removePhoto}>
          <input type="hidden" name="id" value={photo.id} />
          <ConfirmButton label="Excluir a foto" />
        </form>
      </div>
    </dialog>
  );
}
