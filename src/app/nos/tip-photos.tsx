"use client";

import { Notice } from "@/components/notice";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { button } from "@/components/button";
import { ConfirmButton } from "@/components/confirm-button";
import { Field, inputClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { Picture } from "@/components/picture";
import { PHOTO_STAND } from "@/components/stand";
import { SubmitButton } from "@/components/submit-button";
import type { Copies } from "@/lib/shrink";
import type { TipPhoto } from "@/lib/tip-photos";
import { AddPhotos } from "./add-photos";
import { changeTipPhoto, oldPhotoOriginal, removeTipPhoto, sendTipPhoto } from "./tip-actions";

/** Sends one photo of a tip, already made small. Null when it was saved, else a line for the person. */
export function sendPhotoOf(tip: string, { photo, thumb }: Copies) {
  const form = new FormData();
  form.set("tip_id", tip);
  form.set("photo", photo, "foto.jpg");
  form.set("thumb", thumb, "miniatura.jpg");
  return sendTipPhoto(form);
}

type Change = { caption?: string | null; bought?: boolean; gone?: boolean };

/** The photos of a tip: small squares, in two groups once one is bought, that open large. */
export function TipPhotos({ tipId, photos, max }: { tipId: string; photos: TipPhoto[]; max: number }) {
  const router = useRouter();
  const [, start] = useTransition();
  const [open, setOpen] = useState<string | null>(null);
  // What was changed in the large view; the page is read again, with new links, only when it is closed.
  const [changes, setChanges] = useState<Record<string, Change>>({});
  const change = (id: string, c: Change) => setChanges((all) => ({ ...all, [id]: { ...all[id], ...c } }));

  const now = photos.filter((p) => !changes[p.id]?.gone).map((p) => ({ ...p, ...changes[p.id] }));
  const groups = now.some((p) => p.bought)
    ? [
        { name: "Avaliando", list: now.filter((p) => !p.bought) },
        { name: "Comprados", list: now.filter((p) => p.bought) },
      ].filter((g) => g.list.length > 0)
    : [{ name: null, list: now }];
  // The order in the large view is the one the page came with: a photo just marked as bought does not jump away.
  const order = [...photos.filter((p) => !p.bought), ...photos.filter((p) => p.bought)].map((p) => p.id).filter((id) => !changes[id]?.gone);
  const at = open ? order.indexOf(open) : -1;
  const current = now.find((p) => p.id === open);

  function refresh() {
    setOpen(null);
    start(() => {
      router.refresh();
      setChanges({});
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {groups.map((g) => (
        <div key={g.name ?? ""} className="flex flex-col gap-1">
          {g.name ? <h3>{g.name}</h3> : null}
          <ul className="grid grid-cols-3 gap-1 min-[390px]:grid-cols-4">
            {g.list.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => setOpen(p.id)} aria-label={`Abrir a foto${p.caption ? `: ${p.caption}` : ` ${order.indexOf(p.id) + 1}`}`} className="block w-full cursor-pointer rounded-field">
                  <Picture src={p.thumb} stand={PHOTO_STAND} on="surface" className="aspect-square rounded-field" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <AddPhotos
        count={photos.length}
        max={max}
        of="dica"
        camera
        send={(copies) => sendPhotoOf(tipId, copies)}
      />
      {current ? (
        <LargePhoto
          photo={current}
          place={`${at + 1} de ${order.length}`}
          previous={at > 0 ? () => setOpen(order[at - 1]) : null}
          next={at < order.length - 1 ? () => setOpen(order[at + 1]) : null}
          change={(c) => change(current.id, c)}
          remove={() => {
            change(current.id, { gone: true });
            const beside = order[at + 1] ?? order[at - 1];
            if (beside) setOpen(beside);
            else refresh(); // the large view goes with its last photo
          }}
          close={() => (Object.keys(changes).length > 0 ? refresh() : setOpen(null))}
        />
      ) : null}
    </div>
  );
}

type Large = { photo: TipPhoto; place: string; previous: (() => void) | null; next: (() => void) | null; change: (c: Change) => void; remove: () => void; close: () => void };

function LargePhoto({ photo, place, previous, next, change, remove, close }: Large) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [notice, setNotice] = useState<{ id: string; text: string } | null>(null);
  const [saving, start] = useTransition();
  useEffect(() => dialog.current?.showModal(), []);
  const failed = (text: string) => setNotice({ id: photo.id, text });
  const step = (label: string, go: (() => void) | null) => (
    <button type="button" onClick={go ?? undefined} disabled={!go} className={`${button.secondary} disabled:opacity-40`}>
      {label}
    </button>
  );

  return (
    <dialog ref={dialog} onClose={close} aria-label="Foto da dica" className="m-auto max-h-dvh w-full max-w-md rounded-block bg-white p-4 backdrop:bg-ink/80">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-meta text-muted">{place}</span>
          <button type="button" onClick={() => dialog.current?.close()} className={button.secondary}>
            Fechar
          </button>
        </div>
        <Original key={photo.id} photo={photo} />
        <div className="flex justify-between gap-2">
          {step("‹ Anterior", previous)}
          {step("Próxima ›", next)}
        </div>
        {photo.caption ? <p className="wrap-anywhere">{photo.caption}</p> : null}
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={photo.bought}
            disabled={saving}
            className="size-5"
            onChange={(e) => {
              const bought = e.target.checked;
              change({ bought });
              setNotice(null);
              start(async () => {
                if (await changeTipPhoto(photo.id, { bought }).catch(() => false)) return;
                change({ bought: !bought });
                failed("Não consegui salvar. Tente de novo.");
              });
            }}
          />
          Comprado
        </label>
        <NoticeForm
          key={`caption-${photo.id}`}
          submit={<SubmitButton className="self-end">Salvar</SubmitButton>}
          action={async (_, form) => {
            const caption = String(form.get("caption") ?? "").trim();
            if (!(await changeTipPhoto(photo.id, { caption }).catch(() => false))) return "Não consegui salvar a legenda.";
            change({ caption: caption || null });
            return null;
          }}
        >
          <Field label="Legenda">
            <input key={photo.caption} name="caption" defaultValue={photo.caption ?? ""} maxLength={300} className={inputClass} />
          </Field>
        </NoticeForm>
        {notice?.id === photo.id ? (
          <Notice kind="danger" role="alert">
            {notice.text}
          </Notice>
        ) : null}
        <form
          key={`delete-${photo.id}`}
          action={async () => {
            if (await removeTipPhoto(photo.id).catch(() => false)) remove();
            else failed("Não consegui excluir a foto. Tente de novo.");
          }}
        >
          <ConfirmButton label="Excluir a foto" />
        </form>
      </div>
    </dialog>
  );
}

/** The photo large. An old one has no link on the page: its original is asked for here, once it is opened. */
function Original({ photo }: { photo: TipPhoto }) {
  const [url, setUrl] = useState(photo.url);
  const [closed, setClosed] = useState(!photo.old && !photo.url);
  useEffect(() => {
    if (!photo.old) return;
    let left = false;
    oldPhotoOriginal(photo.id)
      .then((o) => {
        if (left) return;
        if (o === "done" || !o.url) setClosed(true);
        else setUrl(o.url);
      })
      .catch(() => left || setClosed(true));
    return () => {
      left = true;
    };
  }, [photo.id, photo.old]);

  if (closed) return <p>Não consegui abrir essa foto.</p>;
  if (!url) return <p className="text-muted">Abrindo a foto original…</p>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={photo.caption ?? "Foto da dica"} referrerPolicy="no-referrer" onError={() => setClosed(true)} decoding="async" className="aspect-square max-h-[60dvh] w-full object-contain" />;
}
