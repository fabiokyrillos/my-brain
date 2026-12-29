"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { Changed, CoverChoice, Owner } from "@/lib/covers";
import { type Candidate, photoAt } from "@/lib/wikimedia";
import { button } from "@/components/button";
import { useCloseSheet } from "@/components/dialog";
import { DeleteForm } from "@/components/delete-form";
import { Saved, useSaved } from "@/components/saved";
import { type Done, OFFLINE, useSay } from "@/components/done-line";
import { Empty } from "@/components/block";
import { Notice } from "@/components/notice";
import { Lost } from "@/components/lost";
import { Picture } from "@/components/picture";
import { Sheet, useSheet } from "@/components/sheet";
import { PHOTO_STAND, type StandIn } from "@/components/stand";
import { WorkButton } from "@/components/submit-button";
import { download } from "@/lib/shrink";
import { coverDone, sendPhoto } from "./cover-changes";
import { chooseCoverPhoto, coverPhotos, removeCover, searchCover } from "./tip-actions";

/** "Escolher capa": the control, and the dialog with the three ways. `has`: there is a cover to take away. */
export function ChooseCover({ label = "Escolher capa", ...of }: { city: string; has: boolean; stand: StandIn; label?: string }) {
  const { open, opener, show, closed } = useSheet();
  return (
    <>
      <button ref={opener} type="button" aria-haspopup="dialog" onClick={(e) => show(e.currentTarget)} className={button.tonal}>
        {label}
      </button>
      {open ? <CoverSheet title={label} closed={closed} opener={opener} {...of} /> : null}
    </>
  );
}

/** That dialog alone, for what has a control of its own. */
export function CoverSheet({ city, has, stand, ...sheet }: { city: string; has: boolean; stand: StandIn } & Pick<React.ComponentProps<typeof Sheet>, "title" | "closed" | "opener">) {
  const say = useSay();
  const outer = useSaved();
  return (
    <Sheet {...sheet}>
      <Ways city={city} has={has} stand={stand} saved={outer ?? say} />
    </Sheet>
  );
}

type Problem = { in: "photos" | "wiki" | "file"; text: string } | null;
/** What is under way: a photo of a tip by its id, or one of the other ways. */
type Busy = string | "wiki" | "use" | "file" | null;

function Ways({ city, has, stand, saved }: { city: string; has: boolean; stand: StandIn; saved: (done: Done) => void }) {
  const close = useCloseSheet();
  const owner: Owner = { of: "city", id: city };
  const done = (what: Done) => {
    close();
    saved(what);
  };
  const [photos, setPhotos] = useState<CoverChoice[] | "failed" | null>(null);
  const [found, setFound] = useState<Candidate | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [problem, setProblem] = useState<Problem>(null);
  const [, start] = useTransition();
  const use = useRef<HTMLButtonElement>(null);

  const [tries, setTries] = useState(0);
  useEffect(() => {
    let left = false;
    coverPhotos(city)
      .then((all) => left || setPhotos(all ?? "failed"))
      .catch(() => left || setPhotos("failed"));
    return () => {
      left = true;
    };
  }, [city, tries]);
  useEffect(() => {
    if (found) use.current?.focus();
  }, [found]);

  /** One thing at a time; the dialog closes when a cover is saved. Null: it stays open, with something else in it. */
  const run = (what: NonNullable<Busy>, where: NonNullable<Problem>["in"], work: () => Promise<Changed | string | null>) => {
    if (busy) return;
    setBusy(what);
    setProblem(null);
    start(async () => {
      const answer = await work().catch(() => OFFLINE);
      setBusy(null);
      if (typeof answer === "string") setProblem({ in: where, text: answer });
      else if (answer) done(coverDone("Capa salva.", owner, answer));
    });
  };
  const said = (where: NonNullable<Problem>["in"]) =>
    problem?.in === where ? (
      <Notice kind="warning" role="alert">
        {problem.text}
      </Notice>
    ) : null;

  const search = () =>
    run("wiki", "wiki", async () => {
      const answer = await searchCover(city);
      if (answer === "none") return "Não achei uma foto que possa ser usada.";
      if (answer === "failed") return "Não consegui falar com a Wikipédia. Tente de novo.";
      setFound(answer.photo);
      return null;
    });
  const confirm = (from: Candidate) =>
    run("use", "wiki", async () => {
      const at = photoAt(from.url);
      const file = at ? await download(at) : null;
      return file ? sendPhoto(owner, file, from) : "Não consegui baixar a foto. Tente de novo.";
    });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-4 pt-1 pb-6">
      <section className="flex flex-col gap-2">
        <h3>Das fotos desta cidade</h3>
        {photos === null ? <p className="min-h-20 text-muted">Buscando as fotos…</p> : null}
        {photos === "failed" ? (
          <Lost
            what="Não consegui ler as fotos agora."
            pending={false}
            onRetry={() => {
              setPhotos(null);
              setTries(tries + 1);
            }}
          >
            Elas estão guardadas.
          </Lost>
        ) : null}
        {Array.isArray(photos) && photos.length === 0 ? <Empty>Nenhuma dica desta cidade tem foto ainda.</Empty> : null}
        {Array.isArray(photos) && photos.length > 0 ? (
          <ul className="grid grid-cols-4 gap-2">
            {photos.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  aria-label={`Usar a foto ${i + 1}, de ${p.tip}`}
                  aria-pressed={p.chosen}
                  aria-busy={busy === p.id}
                  onClick={() => run(p.id, "photos", () => chooseCoverPhoto(city, p.id))}
                  className={`block w-full rounded-field ${p.chosen ? "outline-2 outline-offset-2 outline-ink" : ""} ${busy === p.id ? "opacity-60" : ""}`}
                >
                  <Picture src={p.url} stand={PHOTO_STAND} className="aspect-square rounded-field" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {said("photos")}
      </section>

      <section className="flex flex-col items-start gap-2">
        <h3>Da Wikipédia</h3>
        {found ? (
          <>
            <Picture src={found.preview} stand={stand} className="aspect-video w-full rounded-card" />
            <p className="text-meta wrap-anywhere text-muted">Foto: {found.credit}</p>
            <p className="text-meta wrap-anywhere text-muted">Da página “{found.page}”</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button ref={use} type="button" aria-disabled={busy !== null} aria-busy={busy === "use"} onClick={() => confirm(found)} className={button.primary}>
                {busy === "use" ? "Guardando…" : "Usar esta capa"}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!busy) setFound(null);
                  setProblem(null);
                }}
                className={button.tonal}
              >
                Agora não
              </button>
            </div>
          </>
        ) : (
          <WorkButton pending={busy === "wiki"} waiting="Buscando…" onClick={search} className="cursor-pointer">
            Buscar na Wikipédia
          </WorkButton>
        )}
        {said("wiki")}
      </section>

      <section className="flex flex-col items-start gap-2">
        <h3>Uma foto de vocês</h3>
        <label className={`${button.secondary} has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${busy ? "opacity-60" : "cursor-pointer"}`}>
          {busy === "file" ? "Enviando a foto…" : "Enviar uma foto"}
          <input
            type="file"
            accept="image/*"
            disabled={busy !== null}
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) run("file", "file", () => sendPhoto(owner, file));
            }}
          />
        </label>
        {said("file")}
      </section>

      {has ? (
        <Saved.Provider value={done}>
          <TakeAway owner={owner} label="Tirar a capa" said="Capa tirada." />
        </Saved.Provider>
      ) : null}
    </div>
  );
}

/** Takes the photo away, after a second press, with its way back. */
export const TakeAway = ({ owner, label, said }: { owner: Owner; label: string; said: string }) => (
  <DeleteForm
    action={async () => {
      const answer = await removeCover(owner);
      return typeof answer === "string" ? answer : { done: coverDone(said, owner, answer) };
    }}
    id={owner.id}
    label={label}
    confirmLabel={`Confirmar: ${label.toLowerCase()}`}
    said={said}
  />
);
