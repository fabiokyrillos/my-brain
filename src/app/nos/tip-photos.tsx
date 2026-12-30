"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Block } from "@/components/block";
import { type PhotoChanges, PhotoViewer } from "@/components/photo-viewer";
import { Picture } from "@/components/picture";
import { FileChoice } from "@/components/send-files";
import { PHOTO_STAND } from "@/components/stand";
import type { Copies } from "@/lib/shrink";
import type { TipPhoto } from "@/lib/tip-photos";
import { useAddPhotos } from "./add-photos";
import { changeTipPhoto, oldPhotoBytes, oldPhotoOriginal, removeTipPhoto, sendTipPhoto } from "./tip-actions";

/** Sends one photo of a tip, already made small. Null when it was saved, else a line for the person. */
export function sendPhotoOf(tip: string, { photo, thumb }: Copies) {
  const form = new FormData();
  form.set("tip_id", tip);
  form.set("photo", photo, "foto.jpg");
  form.set("thumb", thumb, "miniatura.jpg");
  return sendTipPhoto(form);
}

type Of = { tipId: string; /** What they are of. */ of: string; photos: TipPhoto[]; max: number };

/** The photos in the order in which they are seen: in two groups once one is bought. */
const groupsOf = (photos: TipPhoto[]) =>
  photos.some((p) => p.bought)
    ? [
        { name: "Avaliando", list: photos.filter((p) => !p.bought) },
        { name: "Comprados", list: photos.filter((p) => p.bought) },
      ].filter((g) => g.list.length > 0)
    : [{ name: null, list: photos }];

/** The viewer of the photos of a tip, with what can be done to one there. `show`: which one, and what was pressed. */
function useViewer({ of, photos }: Pick<Of, "of" | "photos">) {
  const router = useRouter();
  const [, start] = useTransition();
  const [open, setOpen] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  /** The page is read again, with new links, only when something was changed there. */
  const closed = (changes: PhotoChanges) => {
    setOpen(null);
    if (Object.keys(changes).length > 0) start(() => router.refresh());
  };
  return {
    show: (id: string, from: HTMLElement) => {
      opener.current = from;
      setOpen(id);
    },
    viewer: open ? (
      <PhotoViewer
        photos={groupsOf(photos).flatMap((g) => g.list)}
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
    ) : null,
  };
}

/** Takes all of the head of a tip, whose photo is `first`, and opens it among the others. */
export function TipHeadPhoto({ first, of, photos }: { first: string } & Pick<Of, "of" | "photos">) {
  const { show, viewer } = useViewer({ of, photos });
  return (
    <>
      <button
        type="button"
        data-shows={first}
        aria-haspopup="dialog"
        aria-label={`Abrir a foto: ${of}`}
        onClick={(e) => show(first, e.currentTarget)}
        className="absolute inset-0 rounded-[inherit] focus-visible:-outline-offset-4 focus-visible:outline-sun"
      />
      {viewer}
    </>
  );
}

/** Photos to add to a tip that has none, or only that of its head: large while there is none. */
export function FirstPhotos({ tipId, count, max }: { count: number } & Pick<Of, "tipId" | "max">) {
  const { choose, notice, busy } = useAddPhotos({ count, max, of: "dica", send: (copies) => sendPhotoOf(tipId, copies) });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <FileChoice {...choose("Adicionar foto")} icon="camera" look={count > 0 ? "small" : "drop"} className={count > 0 ? "" : "min-h-28! basis-full desk:max-w-md"} />
        {busy ? null : <FileChoice {...choose("Tirar foto")} capture look="small" className="desk:hidden" />}
      </div>
      {notice}
    </div>
  );
}

/** "Fotos" of a tip: small squares, in two groups once one is bought, that open in the viewer. `said`: how many, in words. */
export function TipPhotos({ tipId, of, photos, max, said }: Of & { said: string | null }) {
  const { show, viewer } = useViewer({ of, photos });
  const { choose, notice, busy, room } = useAddPhotos({ count: photos.length, max, of: "dica", send: (copies) => sendPhotoOf(tipId, copies) });
  const groups = groupsOf(photos);
  const order = groups.flatMap((g) => g.list);

  return (
    <Block
      title="Fotos"
      action={
        room ? (
          <div className="flex flex-wrap justify-end gap-2">
            <FileChoice {...choose("Adicionar")} look="small" />
            {busy ? null : <FileChoice {...choose("Tirar foto")} capture look="small" className="desk:hidden" />}
          </div>
        ) : null
      }
    >
      <div className="flex flex-col gap-3">
        {said ? <p className="text-meta text-muted">{said}</p> : null}
        {notice}
        {groups.map((g) => (
          <div key={g.name ?? ""} className="flex flex-col gap-1">
            {g.name ? <h3>{g.name}</h3> : null}
            <ul className="grid grid-cols-3 gap-2">
              {g.list.map((p) => (
                <li key={p.id}>
                  <button type="button" data-shows={p.id} onClick={(e) => show(p.id, e.currentTarget)} aria-label={`Abrir a foto${p.caption ? `: ${p.caption}` : ` ${order.indexOf(p) + 1}`}`} className="block w-full rounded-field">
                    <Picture src={p.thumb} stand={PHOTO_STAND} className="aspect-square rounded-field" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {viewer}
    </Block>
  );
}
