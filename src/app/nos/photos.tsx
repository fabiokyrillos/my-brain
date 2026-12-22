"use client";

import { Notice } from "@/components/notice";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/confirm-button";
import { Field, inputClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { editCaption, reducePhoto, removePhoto, sendPhoto } from "./actions";
import { AddPhotos } from "./add-photos";
import { download, shrink } from "./shrink";
import { quiet } from "./styles";

/** `old`: a photo of the old app, still at its original size. */
type Photo = { id: string; caption: string | null; url: string | null; old: boolean };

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
    <div className="flex flex-col gap-2 pt-1">
      {photos.length > 0 ? (
        <ul className="grid grid-cols-4 gap-1">
          {photos.map((p, i) => (
            <li key={p.id}>
              <button type="button" onClick={() => setOpen(p.id)} aria-label={`Abrir a foto ${i + 1}${p.caption ? `: ${p.caption}` : ""}`} className="block aspect-square w-full overflow-hidden rounded-field bg-surface text-meta text-muted">
                {/* Not next/image: its optimizer would keep a public copy of a private photo. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.url ? <img src={p.url} alt="" loading="lazy" className="size-full object-cover" /> : "indisponível"}
              </button>
              {p.old ? (
                <button
                  type="button"
                  disabled={reducing !== null}
                  onClick={async () => {
                    setReducing(p.id);
                    setNotice("Reduzindo a foto…");
                    setNotice(REDUCED[await reduce(p)]);
                    setReducing(null);
                    router.refresh();
                  }}
                  className="w-full py-1 text-meta underline disabled:opacity-60"
                >
                  Reduzir
                </button>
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
    <dialog ref={dialog} onClose={close} aria-label="Foto da visita" className="m-auto max-h-dvh w-full max-w-md rounded-card bg-white p-3 backdrop:bg-ink/80">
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
          <SubmitButton className="self-end">Salvar</SubmitButton>
        </NoticeForm>
        <form action={removePhoto}>
          <input type="hidden" name="id" value={photo.id} />
          <ConfirmButton label="Excluir a foto" />
        </form>
      </div>
    </dialog>
  );
}
