"use client";

import { Notice } from "@/components/notice";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { button } from "@/components/button";
import { DeleteForm } from "@/components/delete-form";
import { Field, inputClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { Picture } from "@/components/picture";
import { PHOTO_STAND } from "@/components/stand";
import { SubmitButton, WorkButton } from "@/components/submit-button";
import { editCaption, reducePhoto, removePhoto, sendPhoto } from "./actions";
import { AddPhotos } from "./add-photos";
import { download, shrink } from "./shrink";

/** `thumb`: its small copy, null while it has none. `old`: a photo of the old app, still at its original size. */
type Photo = { id: string; caption: string | null; url: string | null; thumb: string | null; old: boolean };

const MAX_PHOTOS = 10;

const REDUCED = {
  small: null,
  kept: "A foto ficou pequena, mas não consegui apagar o arquivo antigo, que continua guardado: só quem enviou a foto pode apagá-lo.",
  failed: "Não consegui reduzir a foto: ela continua como estava. Recarregue a página e tente de novo.",
};

/** Makes a photo of the old app small here, then sends it to take the place of the old one. */
async function reduce(photo: Photo) {
  const original = photo.url && (await download(photo.url));
  const copies = original && (await shrink(original));
  if (!copies) return "failed";
  const form = new FormData();
  form.set("id", photo.id);
  form.set("photo", copies.photo, "foto.jpg");
  form.set("thumb", copies.thumb, "miniatura.jpg");
  return reducePhoto(form).catch(() => "failed" as const);
}

/** The photos of a visit: squares that open large, and "Adicionar fotos". */
export function Photos({ visitId, photos }: { visitId: string; photos: Photo[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const router = useRouter();
  const [reducing, setReducing] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const current = photos.find((p) => p.id === open);

  return (
    <div className="flex flex-col gap-2 pt-2">
      {photos.length > 0 ? (
        <ul className="grid grid-cols-4 gap-1">
          {photos.map((p, i) => (
            <li key={p.id}>
              <button type="button" onClick={() => setOpen(p.id)} aria-label={`Abrir a foto ${i + 1}${p.caption ? `: ${p.caption}` : ""}`} className="block w-full cursor-pointer rounded-field">
                <Picture src={p.thumb} stand={PHOTO_STAND} on="surface" className="aspect-square rounded-field" />
              </button>
              {p.old ? (
                <WorkButton
                  kind="text"
                  pending={reducing === p.id}
                  disabled={reducing !== null && reducing !== p.id}
                  onClick={async () => {
                    setReducing(p.id);
                    setNotice("Reduzindo a foto…");
                    setNotice(REDUCED[await reduce(p)]);
                    setReducing(null);
                    router.refresh();
                  }}
                >
                  Reduzir
                </WorkButton>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {notice ? (
        <Notice kind="warning" role="status">
          {notice}
        </Notice>
      ) : null}
      <AddPhotos
        count={photos.length}
        max={MAX_PHOTOS}
        of="visita"
        send={({ photo, thumb }) => {
          const form = new FormData();
          form.set("visit_id", visitId);
          form.set("photo", photo, "foto.jpg");
          form.set("thumb", thumb, "miniatura.jpg");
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
    <dialog ref={dialog} onClose={close} aria-label="Foto da visita" className="m-auto max-h-dvh w-full max-w-md rounded-block bg-white p-4 backdrop:bg-ink/80">
      <div className="flex flex-col gap-3">
        <button type="button" onClick={() => dialog.current?.close()} className={`self-end ${button.secondary}`}>
          Fechar
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo.url ? <img src={photo.url} alt={photo.caption ?? "Foto da visita"} decoding="async" className="aspect-square max-h-[60dvh] w-full object-contain" /> : <p>Não consegui abrir essa foto.</p>}
        {photo.caption ? <p className="wrap-anywhere">{photo.caption}</p> : null}
        <NoticeForm action={editCaption} submit={<SubmitButton className="self-end">Salvar</SubmitButton>}>
          <input type="hidden" name="id" value={photo.id} />
          <Field label="Legenda">
            <input key={photo.caption} name="caption" defaultValue={photo.caption ?? ""} maxLength={300} className={inputClass} />
          </Field>
        </NoticeForm>
        <DeleteForm action={removePhoto} id={photo.id} label="Excluir a foto" />
      </div>
    </dialog>
  );
}
