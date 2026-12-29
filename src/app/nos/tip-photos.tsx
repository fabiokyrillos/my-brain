"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { type PhotoChanges, PhotoViewer } from "@/components/photo-viewer";
import { Picture } from "@/components/picture";
import { PHOTO_STAND } from "@/components/stand";
import type { Copies } from "@/lib/shrink";
import type { TipPhoto } from "@/lib/tip-photos";
import { AddPhotos } from "./add-photos";
import { changeTipPhoto, oldPhotoBytes, oldPhotoOriginal, removeTipPhoto, sendTipPhoto } from "./tip-actions";

/** Sends one photo of a tip, already made small. Null when it was saved, else a line for the person. */
export function sendPhotoOf(tip: string, { photo, thumb }: Copies) {
  const form = new FormData();
  form.set("tip_id", tip);
  form.set("photo", photo, "foto.jpg");
  form.set("thumb", thumb, "miniatura.jpg");
  return sendTipPhoto(form);
}

/** The photos of a tip: small squares, in two groups once one is bought, that open in the viewer. `of`: what they are of. */
export function TipPhotos({ tipId, of, photos, max }: { tipId: string; of: string; photos: TipPhoto[]; max: number }) {
  const router = useRouter();
  const [, start] = useTransition();
  const [open, setOpen] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  const groups = photos.some((p) => p.bought)
    ? [
        { name: "Avaliando", list: photos.filter((p) => !p.bought) },
        { name: "Comprados", list: photos.filter((p) => p.bought) },
      ].filter((g) => g.list.length > 0)
    : [{ name: null, list: photos }];
  const order = groups.flatMap((g) => g.list);

  /** The page is read again, with new links, only when something was changed there. */
  const closed = (changes: PhotoChanges) => {
    setOpen(null);
    if (Object.keys(changes).length > 0) start(() => router.refresh());
  };

  return (
    <div className="flex flex-col gap-3">
      {groups.map((g) => (
        <div key={g.name ?? ""} className="flex flex-col gap-1">
          {g.name ? <h3>{g.name}</h3> : null}
          <ul className="grid grid-cols-3 gap-1 min-[390px]:grid-cols-4">
            {g.list.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={(e) => {
                    opener.current = e.currentTarget;
                    setOpen(p.id);
                  }}
                  aria-label={`Abrir a foto${p.caption ? `: ${p.caption}` : ` ${order.indexOf(p) + 1}`}`}
                  className="block w-full rounded-field"
                >
                  <Picture src={p.thumb} stand={PHOTO_STAND} className="aspect-square rounded-field" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <AddPhotos count={photos.length} max={max} of="dica" camera send={(copies) => sendPhotoOf(tipId, copies)} />
      {open ? (
        <PhotoViewer
          photos={order}
          first={open}
          of={of}
          opener={opener}
          closed={closed}
          original={async (id) => {
            const from = await oldPhotoOriginal(id);
            return from === "done" ? null : from.url;
          }}
          bytes={async (id) => {
            const bytes = await oldPhotoBytes(id);
            return typeof bytes === "string" ? null : new Blob([bytes], { type: "image/jpeg" });
          }}
          rename={async (id, caption) => ((await changeTipPhoto(id, { caption })) ? null : "Não consegui salvar a legenda. Tente de novo.")}
          buy={async (id, bought) => ((await changeTipPhoto(id, { bought })) ? null : "Não consegui salvar. Tente de novo.")}
          remove={async (id) => ((await removeTipPhoto(id)) ? null : "Não consegui excluir a foto. Tente de novo.")}
        />
      ) : null}
    </div>
  );
}
