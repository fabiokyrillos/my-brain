"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { button, pill } from "@/components/button";
import { type Done, useSay } from "@/components/done-line";
import { Checked, Field, inputClass } from "@/components/fields";
import { CornerDisc, iconButton } from "@/components/icon-button";
import { useAskToLeave, useLeaveChosen } from "@/components/leave";
import { MoreDetails } from "@/components/more-details";
import { Notice } from "@/components/notice";
import { NoticeForm, type NoticeAction } from "@/components/notice-form";
import { PhotoSquare } from "@/components/photo-square";
import { Picture } from "@/components/picture";
import { useSaved } from "@/components/saved";
import { PHOTO_STAND } from "@/components/stand";
import { Stars } from "@/components/stars";
import { WorkButton } from "@/components/submit-button";
import { Surface } from "@/components/surface";
import { settle } from "@/components/unsaved";
import { COMPUTER } from "@/lib/computer";
import { type Offered, findPlaces } from "@/lib/places";
import { type Copies, shrink } from "@/lib/shrink";
import { counted, fold } from "@/lib/text";
import { overWords, sendingWords } from "@/lib/tip-form";
import { addDays } from "@/lib/time";
import { PHOTOS_PER_VISIT } from "@/lib/waiting";
import { addVisit, sendPhoto } from "./actions";
import { PlaceFields } from "./place-fields";

/** Sends one photo of a visit, already made small. Null when it was saved, else a line for the person. */
export function sendVisitPhoto(visit: string, { photo, thumb }: Copies) {
  const form = new FormData();
  form.set("visit_id", visit);
  form.set("photo", photo, "foto.jpg");
  form.set("thumb", thumb, "miniatura.jpg");
  return sendPhoto(form);
}

/** What the browser says of photos that it cannot read. */
const unreadable = (n: number) => (n === 1 ? "Este navegador não conseguiu ler uma foto (talvez no formato HEIC). Escolha em JPEG ou PNG." : `Este navegador não conseguiu ler ${n} fotos (talvez no formato HEIC). Escolha em JPEG ou PNG.`);
const unsent = (n: number) => (n === 1 ? "A visita está guardada, mas 1 foto não foi enviada." : `A visita está guardada, mas ${n} fotos não foram enviadas.`);

/** A photo chosen and not sent yet. `url` shows it, from the device; `copies` are made while the person goes on, null when it cannot be read. */
type Chosen = { url: string; copies: Promise<Copies | null> };

/** What the form of a visit knows of the places. `usualCity`: offered for a new one. */
export type Places = { all: Offered[]; last: Offered[]; usualCity: string | null };

/**
 * "Registrar visita": where, how good, when, and the photos; the rest is in "Mais detalhes". The visit is saved first, and
 * then its photos go one by one: one that fails can be tried again, and the visit is not lost for it. `place`: where it
 * was, when that is known, which then is said and not asked. `today`: the day of the house.
 */
export function NewVisit({ place, places, today }: { today: string } & ({ place: Offered; places?: undefined } | { place?: undefined; places: Places })) {
  const router = useRouter();
  const say = useSay();
  const saved = useSaved();
  const [fresh, setFresh] = useState<{ key: number; name: string } | null>(null);
  const [photos, setPhotos] = useState<Chosen[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  /** The visit is saved: how its photos go, or how many of them failed. */
  const [stage, setStage] = useState<{ sending: string } | { failed: number } | null>(null);
  const kept = useRef<{ id: string; done: Done } | null>(null);
  /** The visit that this form makes: however many times it is sent, it is one. */
  const id = useRef<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  /** Photos are made small one after the other: ten at once would not fit in the memory of a phone. */
  const line = useRef<Promise<unknown>>(Promise.resolve());
  const urls = useRef(new Set<string>());
  const here = useRef(true);
  // On a phone the first field would bring the keyboard over the rest of the sheet, and over the last places visited.
  useLayoutEffect(() => {
    if (!place && box.current && !matchMedia(COMPUTER).matches) box.current.dataset.focus = "";
  }, [place]);
  useEffect(() => {
    const made = urls.current;
    here.current = true;
    return () => {
      here.current = false;
      made.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);
  const sending = stage !== null && "sending" in stage;
  useAskToLeave(sending, "As fotos ainda estão sendo enviadas. Sair assim mesmo?");

  const drop = (gone: Chosen[]) => {
    for (const { url } of gone) {
      URL.revokeObjectURL(url);
      urls.current.delete(url);
    }
    setPhotos((now) => now.filter((p) => !gone.includes(p)));
  };
  const add = async (files: File[]) => {
    const room = PHOTOS_PER_VISIT - photos.length;
    const over = files.length > room ? overWords(files.length - room, PHOTOS_PER_VISIT, "visita") : null;
    setNotice(over);
    const chosen = files.slice(0, room).map((file): Chosen => {
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      const copies = line.current.then(() => shrink(file));
      line.current = copies;
      return { url, copies };
    });
    setPhotos([...photos, ...chosen]);
    const read = await Promise.all(chosen.map((p) => p.copies));
    const bad = chosen.filter((_, i) => !read[i]);
    if (bad.length === 0) return;
    drop(bad);
    setNotice([unreadable(bad.length), over].filter(Boolean).join(" "));
  };

  /** Goes on also when the sheet was left meanwhile: then the page says how it ended. */
  const send = async (list: Chosen[]) => {
    const visit = kept.current!;
    const failed: Chosen[] = [];
    for (const [i, photo] of list.entries()) {
      setStage({ sending: sendingWords(i + 1, list.length) });
      const copies = await photo.copies;
      if (copies && (await sendVisitPhoto(visit.id, copies).catch(() => "offline")) !== null) failed.push(photo);
    }
    router.refresh();
    if (failed.length === 0) return saved ? saved(visit.done) : say(visit.done);
    if (!here.current) return say({ error: unsent(failed.length), retry: () => void send(failed) });
    setPhotos(failed);
    setStage({ failed: failed.length });
  };

  const save: NoticeAction = async (_, form) => {
    // Sent twice, it is one visit.
    const before = kept.current;
    if (id.current) form.set("again", "1");
    form.set("visit_id", (id.current ??= crypto.randomUUID()));
    const visit = before ?? (await addVisit(form));
    if ("error" in visit) return visit.error;
    kept.current = visit;
    if (photos.length === 0) return { done: visit.done };
    if (before) return { stays: true };
    // Not awaited: while the action of a form runs, no link of the app opens.
    void send(photos);
    return { stays: true };
  };
  // Saved, what was typed is not lost any more: only a photo that did not go is.
  useEffect(() => {
    const form = box.current?.closest("form");
    if (stage && form) settle(form);
  });

  return (
    <NoticeForm action={save} submit={<Foot stage={stage} again={() => void send(photos)} without={() => (saved ? saved(kept.current!.done) : say(kept.current!.done))} />}>
      {photos.length > 0 && !sending ? <span hidden data-unsaved="" /> : null}
      <div ref={box} tabIndex={-1} inert={stage !== null} className="flex flex-col gap-4 outline-none">
        {place ? (
          <>
            <input type="hidden" name="place_id" value={place.id} />
            <input type="hidden" name="wished" value={place.wanted ? "1" : ""} />
            <Where name={place.name} hint={place.neighborhood} />
          </>
        ) : (
          <WhereField places={places} fresh={fresh?.name ?? null} create={(name) => setFresh(name === null ? null : { key: (fresh?.key ?? 0) + 1, name })} />
        )}
        <Stars focus={Boolean(place)} name="rating" label="Que nota? (opcional)" />
        <DayField today={today} />
        <PhotoField photos={photos} notice={notice} add={(files) => void add(files)} remove={(photo) => drop([photo])} />
        <MoreDetails of={fresh ? "Tipo, bairro, pratos, com quem, o que acharam" : "Pratos, com quem, o que acharam"}>
          {fresh && places ? (
            <PlaceFields key={fresh.key} saved={{ name: fresh.name }} usualCity={places.usualCity} named={(name) => setFresh({ ...fresh, name })} />
          ) : null}
          <VisitDetails />
        </MoreDetails>
      </div>
    </NoticeForm>
  );
}

/** The button of the form, and what follows a photo that failed. */
function Foot({ stage, again, without }: { stage: { sending: string } | { failed: number } | null; again: () => void; without: () => void }) {
  const { pending } = useFormStatus();
  if (stage && "failed" in stage) {
    return (
      <>
        <Notice kind="danger" role="alert">
          {unsent(stage.failed)}
        </Notice>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={without} className={button.secondary}>
            {stage.failed === 1 ? "Ficar sem ela" : "Ficar sem elas"}
          </button>
          <button type="button" autoFocus onClick={again} className={button.primary}>
            Tentar de novo
          </button>
        </div>
      </>
    );
  }
  return (
    <WorkButton type="submit" kind="primary" pending={pending || stage !== null} waiting={stage?.sending}>
      Guardar
    </WorkButton>
  );
}

/** Where it was, said: the name, and the neighbourhood or that it is new. */
const Where = ({ name, hint, children }: { name: string; hint: string | null; children?: React.ReactNode }) => (
  <div className="flex min-h-field items-center justify-between gap-3">
    <p className="min-w-0 wrap-anywhere">
      <span className="font-semibold">{name}</span>
      {hint ? <span className="text-meta text-muted"> · {hint}</span> : null}
    </p>
    {children}
  </div>
);

/**
 * "Onde vocês foram?": one field that searches the places, those wanted first; while it is empty, the last three visited.
 * A name that is not there is created: `create`, whose name the form keeps (`fresh`), as it may change in its details.
 */
function WhereField({ places, fresh, create }: { places: Places; fresh: string | null; create: (name: string | null) => void }) {
  const [chosen, setChosen] = useState<Offered | null>(null);
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  /** Which of the two takes the focus once it is there. */
  const aim = useRef(false);
  const id = useId();
  const { found, fresh: name } = findPlaces(places.all, text);
  const options: { key: string; label: string; hint: string | null; pick: () => void }[] = [
    ...found.map((p) => ({ key: p.id, label: p.name, hint: [p.neighborhood, p.wanted && "Quero ir"].filter(Boolean).join(" · ") || null, pick: () => setChosen(p) })),
    ...(name ? [{ key: "novo", label: `Criar “${name}”`, hint: null, pick: () => create(name) }] : []),
  ];
  const known = chosen !== null || fresh !== null;
  useEffect(() => {
    if (aim.current) (known ? again : field).current?.focus();
    aim.current = false;
  }, [known]);

  const pick = (option: (typeof options)[number]) => {
    aim.current = true;
    option.pick();
    setText("");
    setOpen(false);
  };
  const go = (to: number) => {
    setOpen(true);
    setAt(Math.min(Math.max(to, 0), options.length - 1));
  };

  if (known) {
    return (
      <>
        <input type="hidden" name="place_id" value={chosen?.id ?? ""} />
        <input type="hidden" name="wished" value={chosen?.wanted ? "1" : ""} />
        <Where name={chosen?.name ?? fresh!} hint={chosen ? chosen.neighborhood : "lugar novo"}>
          <button
            ref={again}
            type="button"
            aria-label="Trocar o lugar"
            onClick={() => {
              aim.current = true;
              setChosen(null);
              create(null);
            }}
            className={button.tonal}
          >
            Trocar
          </button>
        </Where>
      </>
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <input type="hidden" name="place_id" value="" />
      <Field label="Onde vocês foram?">
        <input
          ref={field}
          data-focus
          role="combobox"
          aria-expanded={open && options.length > 0}
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={open && options[at] ? `${id}-${at}` : undefined}
          autoComplete="off"
          enterKeyHint="next"
          maxLength={120}
          placeholder="Nome ou bairro"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setAt(0);
            setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onBlur={() => {
            const same = places.all.filter((p) => fold(p.name) === fold(text.trim()));
            // The name of one place, typed whole, is that place.
            if (same.length === 1) setChosen(same[0]);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              go(open ? at + (e.key === "ArrowDown" ? 1 : -1) : at);
            } else if (e.key === "Enter") {
              // The form is sent only once there is a place.
              e.preventDefault();
              if (options[at]) pick(options[at]);
            } else if (e.key === "Escape" && open && options.length > 0) {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
            }
          }}
          className={inputClass}
        />
      </Field>
      <ul id={id} role="listbox" aria-label="Lugares" hidden={!open || options.length === 0} className="max-h-72 overflow-y-auto overscroll-contain rounded-field raised">
        {options.map((o, i) => (
          <li
            key={o.key}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === at}
            // The field keeps the focus.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(o)}
            className={`flex min-h-control cursor-pointer flex-wrap items-center gap-x-2 px-3 py-1 wrap-anywhere ${i === at ? "bg-sunken" : ""}`}
          >
            <span className="font-semibold">{o.label}</span>
            {o.hint ? <span className="text-meta text-muted">{o.hint}</span> : null}
          </li>
        ))}
      </ul>
      {text.trim() || places.last.length === 0 ? null : (
        <div role="group" aria-label="Os últimos" className="flex flex-wrap gap-2">
          {places.last.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                aim.current = true;
                setChosen(p);
              }}
              className={`${pill(false)} max-w-full`}
            >
              <span className="truncate">{p.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** The day: "Hoje", "Ontem", or another, which opens the date. `saved`: that of a visit that is edited. */
function DayField({ today, saved = today }: { today: string; saved?: string }) {
  const yesterday = addDays(today, -1);
  const [day, setDay] = useState<"hoje" | "ontem" | "outro">(saved === today ? "hoje" : saved === yesterday ? "ontem" : "outro");
  const [chosen, setChosen] = useState(false);
  const id = useId();
  const words = { hoje: "Hoje", ontem: "Ontem", outro: "Outro dia" };
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-1.5">
      <span id={id} className="text-label">
        Quando foi?
      </span>
      <div className="flex flex-wrap gap-2">
        {(["hoje", "ontem", "outro"] as const).map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={d === day}
            onClick={() => {
              setDay(d);
              setChosen(true);
            }}
            className={pill(d === day)}
          >
            {words[d]}
          </button>
        ))}
      </div>
      {day === "outro" ? (
        <Checked>
          <input type="date" name="date" aria-label="Dia da visita" autoFocus={chosen} defaultValue={saved === today || saved === yesterday ? "" : saved} max={today} required className={inputClass} />
        </Checked>
      ) : (
        <input type="hidden" name="date" value={day === "hoje" ? today : yesterday} />
      )}
    </div>
  );
}

/** The photos chosen, each with its "x", and the squares that choose more or take one. Nothing is sent from here. */
function PhotoField({ photos, notice, add, remove }: { photos: Chosen[]; notice: string | null; add: (files: File[]) => void; remove: (photo: Chosen) => void }) {
  const { pending } = useFormStatus();
  const box = useRef<HTMLFieldSetElement>(null);
  const leaves = useLeaveChosen(box, photos);
  return (
    <fieldset ref={box} className="flex min-w-0 flex-col gap-2">
      <legend className="pb-1.5 text-label">Fotos (opcional)</legend>
      <ul className="flex flex-wrap gap-3">
        {photos.map((p, i) => (
          <li key={p.url} className="relative">
            <Picture src={p.url} stand={PHOTO_STAND} className="size-18 rounded-field" />
            <button
              type="button"
              aria-label={`Tirar a foto ${i + 1}`}
              disabled={pending}
              onClick={(e) => {
                if (document.activeElement === e.currentTarget) leaves(i);
                remove(p);
              }}
              className={iconButton.corner}
            >
              <CornerDisc icon="close" />
            </button>
          </li>
        ))}
        {photos.length < PHOTOS_PER_VISIT ? (
          <>
            <li>
              <PhotoSquare name="Escolher fotos" word="Fotos" icon="photo" disabled={pending} chosen={add} />
            </li>
            <li className="desk:hidden">
              <PhotoSquare name="Tirar uma foto" word="Câmera" icon="camera" camera disabled={pending} chosen={add} />
            </li>
          </>
        ) : null}
      </ul>
      <span role="status" className="sr-only">
        {photos.length > 0 ? counted(photos.length, "foto escolhida", "fotos escolhidas") : ""}
      </span>
      {notice ? (
        <Notice kind="warning" role="status">
          {notice}
        </Notice>
      ) : null}
    </fieldset>
  );
}

export type SavedVisit = { id: string; visited_on: string; rating: number | null; notes: string | null; companions: string | null; visit_items: { id: string; name: string; rating: number | null; notes: string | null }[] };

/** The fields of a visit that is edited: all of them in sight. */
export function VisitFields({ v, today }: { v: SavedVisit; today: string }) {
  return (
    <>
      <input type="hidden" name="id" value={v.id} />
      <Stars focus name="rating" label="Nota (opcional)" value={v.rating} />
      <DayField today={today} saved={v.visited_on} />
      <VisitDetails v={v} />
    </>
  );
}

function VisitDetails({ v }: { v?: SavedVisit }) {
  return (
    <>
      <Field label="O que vocês acharam? (opcional)">
        <textarea name="notes" defaultValue={v?.notes ?? ""} rows={2} maxLength={2000} className={inputClass} />
      </Field>
      <Field label="Com quem (opcional)">
        <input name="companions" defaultValue={v?.companions ?? ""} maxLength={200} className={inputClass} />
      </Field>
      <DishFields saved={v?.visit_items} />
    </>
  );
}

type Dish = SavedVisit["visit_items"][number];

/** What was ordered: rows added one by one, each with its own stars. A row with no name is not saved. */
function DishFields({ saved = [] }: { saved?: Dish[] }) {
  const [rows, setRows] = useState(() => saved.map((dish) => ({ key: dish.id, dish: dish as Dish | null })));
  const box = useRef<HTMLFieldSetElement>(null);
  const added = useRef(false);
  useEffect(() => {
    if (added.current) [...(box.current?.querySelectorAll<HTMLInputElement>("[name=item_name]") ?? [])].at(-1)?.focus();
    added.current = false;
  }, [rows]);
  return (
    <fieldset ref={box} className="flex min-w-0 flex-col gap-2">
      <legend className="pb-1.5 text-label">Pratos (opcional)</legend>
      {rows.map(({ key, dish }) => (
        <Surface room="p-2" key={key} className="flex flex-col gap-1">
          <input type="hidden" name="item_id" value={dish?.id ?? ""} />
          <div className="flex items-center gap-2">
            <input name="item_name" defaultValue={dish?.name} maxLength={120} placeholder="Prato" aria-label="Prato" className={`${inputClass} flex-1`} />
            <button type="button" onClick={() => setRows(rows.filter((r) => r.key !== key))} className={button.tonal}>
              Tirar
            </button>
          </div>
          <Stars small name="item_rating" label="Nota do prato" value={dish?.rating ?? null} />
          <input name="item_notes" defaultValue={dish?.notes ?? ""} maxLength={500} placeholder="Observação" aria-label="Observação do prato" className={inputClass} />
        </Surface>
      ))}
      <button
        type="button"
        onClick={() => {
          added.current = true;
          setRows([...rows, { key: crypto.randomUUID(), dish: null }]);
        }}
        className={`self-start ${button.tonal}`}
      >
        Adicionar prato
      </button>
    </fieldset>
  );
}
