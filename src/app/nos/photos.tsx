"use client";

import { Notice } from "@/components/notice";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PhotoViewer } from "@/components/photo-viewer";
import { Picture } from "@/components/picture";
import { PHOTO_STAND } from "@/components/stand";
import { WorkButton } from "@/components/submit-button";
import { editCaption, reducePhoto, removePhoto, sendPhoto } from "./actions";
import { AddPhotos } from "./add-photos";
import { download, shrink } from "@/lib/shrink";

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

const formOf = (fields: Record<string, string>) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return form;
};

/** The photos of a visit: small squares that open in the viewer, and "Adicionar fotos". `of`: what they are of. */
export function Photos({ visitId, of, photos }: { visitId: string; of: string; photos: Photo[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const router = useRouter();
  const [reducing, setReducing] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-2 pt-2">
      {photos.length > 0 ? (
        <ul className="flex flex-wrap gap-1">
          {photos.map((p, i) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={(e) => {
                  opener.current = e.currentTarget;
                  setOpen(p.id);
                }}
                aria-label={`Abrir a foto ${i + 1}${p.caption ? `: ${p.caption}` : ""}`}
                className="block rounded-field"
              >
                <Picture src={p.thumb} stand={PHOTO_STAND} className="size-18 rounded-field" />
              </button>
              {p.old ? (
                <WorkButton
                  kind="tonal"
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
      {open ? (
        <PhotoViewer
          // The link of an old one is on the page, as that of any other.
          photos={photos.map((p) => ({ ...p, old: false }))}
          first={open}
          of={of}
          opener={opener}
          closed={() => setOpen(null)}
          rename={(id, caption) => editCaption(null, formOf({ id, caption }))}
          remove={(id) => removePhoto(null, formOf({ id }))}
        />
      ) : null}
    </div>
  );
}
