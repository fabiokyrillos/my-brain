"use client";

import { useEffect, useRef, useState } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { Field, inputClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { editCaption, removePhoto, sendPhoto } from "./actions";
import { AddPhotos } from "./add-photos";
import { quiet, save } from "./styles";

type Photo = { id: string; caption: string | null; url: string | null };

const MAX_PHOTOS = 10;

/** The photos of a visit: squares that open large, and "Adicionar fotos". */
export function Photos({ visitId, photos }: { visitId: string; photos: Photo[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const current = photos.find((p) => p.id === open);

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
      <AddPhotos
        count={photos.length}
        max={MAX_PHOTOS}
        of="visita"
        send={({ photo }) => {
          const form = new FormData();
          form.set("visit_id", visitId);
          form.set("photo", photo, "foto.jpg");
          return sendPhoto(form);
        }}
      />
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
