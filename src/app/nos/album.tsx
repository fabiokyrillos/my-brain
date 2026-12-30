"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Block } from "@/components/block";
import { useSay } from "@/components/done-line";
import { LinkPending } from "@/components/link-pending";
import { type PhotoChanges, PhotoViewer } from "@/components/photo-viewer";
import { Picture } from "@/components/picture";
import { useSaved } from "@/components/saved";
import { FileChoice } from "@/components/send-files";
import { Opener } from "@/components/sheet";
import { PHOTO_STAND } from "@/components/stand";
import { PHOTOS_PER_TRIP, type Square, albumProblem, isProblem, overAlbum, roomWords, squaresOf } from "@/lib/album";
import { counted } from "@/lib/text";
import type { AlbumPhoto } from "@/lib/trip-album";
import { albumPage } from "@/lib/trip-address";
import { useAddPhotos } from "./add-photos";
import { coverOfAlbum, removeAlbumPhoto, sendAlbumPhoto, writeAlbumCaption } from "./album-actions";
import { coverDone } from "./cover-changes";

/** `of`: the name of the trip. */
type Of = { trip: string; of: string; photos: AlbumPhoto[] };

/** "Adicionar fotos" and "Tirar foto", for the album of a trip that has `count`. */
const useAddToAlbum = (trip: string, count: number, all?: (n: number) => void) =>
  useAddPhotos({
    count,
    max: PHOTOS_PER_TRIP,
    over: overAlbum,
    words: (answer, n) => (isProblem(answer) ? albumProblem(answer, n) : answer),
    lost: "lost",
    all,
    send: ({ photo, thumb }) => {
      const form = new FormData();
      form.set("trip_id", trip);
      form.set("photo", photo, "foto.jpg");
      form.set("thumb", thumb, "miniatura.jpg");
      return sendAlbumPhoto(form);
    },
  });

/** The viewer, which passes through all of them. */
function useAlbumViewer({ of, photos }: Of) {
  const router = useRouter();
  const say = useSay();
  const [, start] = useTransition();
  const [open, setOpen] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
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
        photos={photos}
        first={open}
        of={of}
        opener={opener}
        closed={closed}
        rename={async (id, caption) => ((await writeAlbumCaption(id, caption)) ? null : "Não consegui salvar a legenda. Tente de novo.")}
        cover={async (id) => {
          const answer = await coverOfAlbum(id);
          if (typeof answer === "string") return answer;
          say(coverDone("Foto da viagem salva.", { of: "trip", id: answer.trip }, answer.changed));
          return null;
        }}
        remove={async (id) => ((await removeAlbumPhoto(id)) ? null : "Não consegui excluir a foto. Tente de novo.")}
      />
    ) : null,
  };
}

type Adding = ReturnType<typeof useAddToAlbum>;
/** While there is none: large, with how many may come. */
const FirstOnes = ({ choose, notice, busy }: Adding) => (
  <div className="flex flex-col gap-2">
    <FileChoice {...choose("Adicionar fotos")} icon="camera" look="drop" under={busy ? undefined : `várias de uma vez, até ${PHOTOS_PER_TRIP}`} className="min-h-28! w-full" />
    {busy ? null : <FileChoice {...choose("Tirar foto")} capture look="small" className="self-start desk:hidden" />}
    {notice}
  </div>
);

/** Beside the name of the block, or of the page. */
const More = ({ choose, busy, room }: Adding) =>
  room ? (
    <div className="flex flex-wrap justify-end gap-2">
      <FileChoice {...choose("Adicionar")} look="small" />
      {busy ? null : <FileChoice {...choose("Tirar foto")} capture look="small" className="desk:hidden" />}
    </div>
  ) : null;

const square = "relative block aspect-square w-full overflow-hidden rounded-field";
const Thumb = ({ photo, place, show, className = "" }: { photo: AlbumPhoto; place: number; show: (id: string, from: HTMLElement) => void; className?: string }) => (
  <button type="button" data-shows={photo.id} aria-haspopup="dialog" onClick={(e) => show(photo.id, e.currentTarget)} aria-label={`Abrir a foto${photo.caption ? `: ${photo.caption}` : ` ${place + 1}`}`} className={`${square} ${className}`}>
    <Picture src={photo.thumb} stand={PHOTO_STAND} className="size-full" />
  </button>
);

/** "Fotos" in "Resumo": the first ones, and the way to all of them. */
export function Album({ trip, of, photos }: Of) {
  const adding = useAddToAlbum(trip, photos.length);
  const { show, viewer } = useAlbumViewer({ trip, of, photos });
  if (photos.length === 0) {
    return (
      <Block title="Fotos">
        <FirstOnes {...adding} />
      </Block>
    );
  }
  const drawn = (is: Square, place: number, className: string) =>
    is === "photo" ? (
      <Thumb photo={photos[place]} place={place} show={show} className={className} />
    ) : is ? (
      <Link href={albumPage(trip)} aria-label={`Ver as ${photos.length} fotos`} className={`${square} ${className}`}>
        <Picture src={photos[place].thumb} stand={PHOTO_STAND} className="size-full" />
        <span aria-hidden className="absolute inset-0 grid place-items-center bg-night/60 font-display text-title-2 text-on-night">
          +{is.more}
        </span>
        <LinkPending />
      </Link>
    ) : null;
  return (
    <Block title="Fotos" action={<More {...adding} />}>
      <p className="text-meta text-muted">{roomWords(photos.length)}</p>
      {adding.notice}
      <ul className="grid grid-cols-3 gap-2 desk:grid-cols-4">
        {squaresOf(photos.length).map(({ phone, desk }, place) =>
          phone === "photo" && desk === "photo" ? (
            <li key={photos[place].id}>{drawn("photo", place, "")}</li>
          ) : (
            <li key={photos[place].id} className={phone ? "" : "phone:hidden"}>
              {drawn(phone, place, "desk:hidden")}
              {drawn(desk, place, "phone:hidden")}
            </li>
          ),
        )}
      </ul>
      {viewer}
    </Block>
  );
}

/** All of them, on the page of its own. */
export function WholeAlbum({ trip, of, photos }: Of) {
  const adding = useAddToAlbum(trip, photos.length);
  const { show, viewer } = useAlbumViewer({ trip, of, photos });
  if (photos.length === 0) return <FirstOnes {...adding} />;
  return (
    <section aria-label="Fotos" className="flex flex-col gap-3">
      <div className="flex min-h-control flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="text-label text-muted">{roomWords(photos.length)}</p>
        <More {...adding} />
      </div>
      {adding.notice}
      <ul className="grid grid-cols-3 gap-2 @min-[46rem]/page:grid-cols-5 @min-[63rem]/page:grid-cols-6">
        {photos.map((photo, place) => (
          <li key={photo.id}>
            <Thumb photo={photo} place={place} show={show} />
          </li>
        ))}
      </ul>
      {viewer}
    </section>
  );
}

/** In the "⋯" of a trip to come, whose "Resumo" has "Fotos" only once there is one. */
export const AddToAlbum = (of: { trip: string; count: number }) => (
  <Opener menu fields phone dock="more" label="Adicionar fotos">
    <Adding {...of} />
  </Opener>
);
function Adding({ trip, count }: { trip: string; count: number }) {
  const [page, sheet] = [useSay(), useSaved()];
  const adding = useAddToAlbum(trip, count, (n) => (sheet ?? page)({ text: `${counted(n, "foto guardada", "fotos guardadas")}.` }));
  return (
    <>
      {count > 0 ? <p>{roomWords(count)}</p> : null}
      {adding.room ? <FirstOnes {...adding} /> : adding.notice}
    </>
  );
}
