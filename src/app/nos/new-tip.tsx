"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { sayOn } from "@/components/done-line";
import { Icon } from "@/components/icons";
import { useAskToLeave } from "@/components/leave";
import { Notice } from "@/components/notice";
import { NoticeForm, type NoticeAction } from "@/components/notice-form";
import { Picture } from "@/components/picture";
import { FileButtons } from "@/components/send-files";
import { PHOTO_STAND } from "@/components/stand";
import { WorkButton } from "@/components/submit-button";
import { shrink } from "@/lib/shrink";
import { counted } from "@/lib/text";
import { PHOTOS_PER_TIP, notSentWords, overWords, sendingWords } from "@/lib/tip-form";
import { writeTip } from "./tip-actions";
import { sendPhotoOf } from "./tip-photos";

/** A photo chosen and not sent yet; `url` shows it, from the device. */
type Chosen = { url: string; file: File };
type Choice = { photos: Chosen[]; notice: string | null; busy: boolean; add: (files: File[]) => void; remove: (photo: Chosen) => void };
const Photos = createContext<Choice>({ photos: [], notice: null, busy: false, add: () => {}, remove: () => {} });

/**
 * "Nova dica": `children`, with a `PhotoChoice` among them. The tip is saved first; then its photos go one by one, in the
 * order chosen, and its page opens. A photo that cannot be read or sent is left out, and that page says how many were.
 * When the tip is refused nothing is sent, and the photos stay chosen.
 */
export function NewTip({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [photos, setPhotos] = useState<Chosen[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  /** What the button says while the photos go, and until the page of the tip is there. */
  const [sending, setSending] = useState<string | null>(null);
  const [asks, setAsks] = useState(false);
  useAskToLeave(asks, "As fotos ainda estão sendo enviadas. Sair assim mesmo?");

  const here = useRef(true);
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const made = urls.current;
    here.current = true;
    return () => {
      here.current = false;
      made.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const add = (files: File[]) => {
    const room = PHOTOS_PER_TIP - photos.length;
    setPhotos([
      ...photos,
      ...files.slice(0, room).map((file) => {
        const url = URL.createObjectURL(file);
        urls.current.add(url);
        return { url, file };
      }),
    ]);
    setNotice(files.length > room ? overWords(files.length - room, PHOTOS_PER_TIP, "dica") : null);
  };
  const remove = (photo: Chosen) => {
    URL.revokeObjectURL(photo.url);
    urls.current.delete(photo.url);
    setPhotos(photos.filter((p) => p !== photo));
    setNotice(null);
  };

  const send = async (tip: { id: string; page: string }) => {
    setAsks(true);
    let out = 0;
    for (const [i, { file }] of photos.entries()) {
      setSending(sendingWords(i + 1, photos.length));
      const copies = await shrink(file);
      if (!copies || (await sendPhotoOf(tip.id, copies).catch(() => "offline")) !== null) out++;
    }
    setAsks(false);
    // Who left meanwhile is not brought back.
    if (!here.current) return;
    if (out > 0) sayOn(tip.page, { error: notSentWords(out) });
    router.push(tip.page);
  };

  /** A second press that was already on its way finds the tip saved. */
  const saved = useRef(false);
  const save: NoticeAction = async (_, form) => {
    if (saved.current) return { stays: true };
    if (photos.length > 0) form.set("photos", "1");
    const tip = await writeTip(null, form);
    if (!tip || typeof tip === "string") return tip;
    saved.current = true;
    // Not awaited: while the action of a form runs, no link of the app opens, and who chose to leave would stay.
    void send(tip);
    return { stays: true };
  };

  return (
    <Photos.Provider value={{ photos, notice, busy: sending !== null, add, remove }}>
      <NoticeForm action={save} submit={<Save sending={sending} />}>
        {children}
      </NoticeForm>
    </Photos.Provider>
  );
}

function Save({ sending }: { sending: string | null }) {
  const { pending } = useFormStatus();
  return (
    <WorkButton type="submit" pending={pending || sending !== null} waiting={sending ?? undefined} className="max-w-full flex-wrap self-end">
      Guardar
    </WorkButton>
  );
}

/** "Fotos (opcional)": the ones chosen, each with its "x", and the buttons that choose more. Nothing is sent from here. */
export function PhotoChoice() {
  const { photos, notice, busy, add, remove } = useContext(Photos);
  const { pending } = useFormStatus();
  const waiting = busy || pending;
  const box = useRef<HTMLFieldSetElement>(null);
  /** The place of the photo taken away with the keyboard: the focus goes to the one that takes it, or to the button. */
  const gone = useRef<number | null>(null);
  useEffect(() => {
    if (gone.current === null) return;
    const left = box.current?.querySelectorAll<HTMLElement>("li button");
    (left?.[Math.min(gone.current, left.length - 1)] ?? box.current?.querySelector<HTMLElement>("input[type=file]"))?.focus({ preventScroll: true });
    gone.current = null;
  }, [photos]);

  return (
    <fieldset ref={box} className="flex min-w-0 flex-col gap-3">
      <legend className="pb-1.5 text-label">Fotos (opcional)</legend>
      {photos.length > 0 ? (
        <ul aria-label="Fotos escolhidas" className="flex flex-wrap gap-3">
          {photos.map((p, i) => (
            <li key={p.url} className="relative">
              <Picture src={p.url} stand={PHOTO_STAND} on="surface" className="size-20 rounded-field" />
              <button
                type="button"
                aria-label={`Tirar a foto ${i + 1}`}
                disabled={waiting}
                onClick={(e) => {
                  if (document.activeElement === e.currentTarget) gone.current = i;
                  remove(p);
                }}
                className="absolute -top-2 -right-2 grid size-11 cursor-pointer place-items-start justify-items-end rounded-full disabled:opacity-60"
              >
                <span className="grid size-7 place-items-center rounded-full border border-control bg-white">
                  <Icon name="close" size={16} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {photos.length < PHOTOS_PER_TIP ? <FileButtons label="Adicionar fotos" accept="image/*" camera="phone" disabled={waiting} chosen={add} /> : null}
        <span role="status" className="px-1 text-label text-muted">
          {photos.length > 0 ? counted(photos.length, "foto", "fotos") : ""}
        </span>
      </div>
      {notice ? (
        <Notice kind="warning" role="status">
          {notice}
        </Notice>
      ) : null}
    </fieldset>
  );
}
