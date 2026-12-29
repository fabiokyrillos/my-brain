"use client";

import { useEffect, useRef, useState } from "react";
import type { Second } from "@/lib/cover-search";
import type { Changed, Owner } from "@/lib/covers";
import { beginsHere, readyWords } from "@/lib/cities";
import { type Candidate, photoAt } from "@/lib/wikimedia";
import { BackLink } from "@/components/back-link";
import { button } from "@/components/button";
import { DeskBar } from "@/components/desk-bar";
import { type Done, OFFLINE, sayOn, useSay } from "@/components/done-line";
import { IconButton } from "@/components/icon-button";
import { Spinner } from "@/components/icons";
import { useWaysOut } from "@/components/leave";
import { LinkPending } from "@/components/link-pending";
import { Meter } from "@/components/meter";
import { Notice } from "@/components/notice";
import { Picture } from "@/components/picture";
import type { StandIn } from "@/components/stand";
import { useWayBack } from "@/components/trail";
import { download } from "@/lib/shrink";
import Link from "next/link";
import { coverDone, sendPhoto } from "./cover-changes";
import { chooseCoverPhoto, roundPhotos, searchCover } from "./tip-actions";

/** `begins`: how many trips begin in it; `photos`: its tips have some. */
export type RoundCity = { id: string; name: string; where: string; begins: number; photos: boolean; stand: StandIn };

/** A photo that may be the one of a city: of one of its tips, or found at Wikimedia. */
type Shown = { of: "tip"; id: string; url: string; credit: string } | { of: "wiki"; from: Candidate; url: string; credit: string };
/** What is known of the city on the screen. `more`: what "Ver outra" may still ask for; `said`: what came of the last thing asked. */
type Known = { photos: Shown[]; at: number; more: "first" | Second | null; said: "looking" | "none" | "failed" | "no more" | "no answer" | null };
const NOTHING: Known = { photos: [], at: 0, more: null, said: null };

const fromWiki = (from: Candidate): Shown => ({ of: "wiki", from, url: from.preview, credit: `Foto: ${from.credit}, via Wikimedia Commons` });

/** The first look at a city: the photos of its own tips, and only when it has none the search. */
async function look(city: RoundCity): Promise<Known> {
  const own = city.photos ? await roundPhotos(city.id) : [];
  if (own === null) return { ...NOTHING, said: "failed" };
  if (own.length > 0) return { photos: own.map((p) => ({ of: "tip", id: p.id, url: p.url, credit: `Da dica “${p.tip}”` })), at: 0, more: "first", said: null };
  const found = await searchCover(city.id);
  return typeof found === "string" ? { ...NOTHING, said: found } : { photos: [fromWiki(found.photo)], at: 0, more: found.more, said: null };
}

/** "Ver outra": the next one that is known, or else the one that is still to be asked for, and after that the first again. */
async function another(city: RoundCity, now: Known): Promise<Known> {
  if (now.at + 1 < now.photos.length) return { ...now, at: now.at + 1, said: null };
  if (now.more === null) return { ...now, at: 0, said: null };
  const found = await searchCover(city.id, now.more === "first" ? undefined : now.more);
  if (found === "failed") return { ...now, said: "no answer" };
  if (found === "none") return { ...now, more: null, said: "no more" };
  return { photos: [...now.photos, fromWiki(found.photo)], at: now.photos.length, more: found.more, said: null };
}

async function save(city: RoundCity, chosen: Shown | File): Promise<Changed | string> {
  const owner: Owner = { of: "city", id: city.id };
  if (chosen instanceof File) return sendPhoto(owner, chosen);
  if (chosen.of === "tip") return chooseCoverPhoto(city.id, chosen.id);
  const at = photoAt(chosen.from.url);
  const file = at ? await download(at) : null;
  return file ? sendPhoto(owner, file, chosen.from) : "Não consegui baixar a foto.";
}

/**
 * The photos of the cities, one city at a time. A photo is looked for only for the city on the screen, and only after a
 * press that brought it there: loading this address by hand asks for one. The next city comes at once, while the photo of
 * the last one is being saved; one that could not be saved comes again at the end, and what was skipped does not.
 * `cities`: as they were when the round began; `home`: the way back.
 */
export function Round({ cities, home }: { cities: RoundCity[]; home: string }) {
  const [line, setLine] = useState(cities);
  /** How many went by. */
  const [past, setPast] = useState(0);
  const [known, setKnown] = useState<Known>(NOTHING);
  const [began, setBegan] = useState(false);
  const [ready, setReady] = useState(0);
  const [saving, setSaving] = useState<string[]>([]);
  /** Where the person asked to go while a photo was being saved, and how. */
  const [leaving, setLeaving] = useState<{ then: () => void } | null>(null);
  const goingTo = useRef<string | null>(null);
  const say = useSay();
  const [total] = useState(cities.length);
  const city = line.at(past) as RoundCity | undefined;
  const name = useRef<HTMLHeadingElement>(null);
  const file = useRef<HTMLInputElement>(null);

  /** The one whose photo was looked for, if any: the last thing asked is of it. */
  const [looked, setLooked] = useState<RoundCity | null>(null);
  /** The city whose photo is wanted now; a search runs alone, and one for a city that went by meanwhile is never made. */
  const wanted = useRef<string | null>(null);
  const running = useRef(false);
  const ask = async (of: RoundCity, what: (of: RoundCity) => Promise<Known>, failed: Known) => {
    wanted.current = of.id;
    setKnown((now) => ({ ...now, said: "looking" }));
    while (running.current) {
      await new Promise((r) => setTimeout(r, 50));
      if (wanted.current !== of.id) return;
    }
    running.current = true;
    const answer = await what(of).catch(() => failed);
    running.current = false;
    if (wanted.current === of.id) setKnown(answer);
  };
  const lookAt = (of: RoundCity | undefined) => {
    setKnown(NOTHING);
    setLooked(of ?? null);
    wanted.current = null;
    if (of) void ask(of, look, { ...NOTHING, said: "failed" });
  };

  // "Escolher" is the press that brings the first one.
  const pressed = useWayBack()?.direct === true;
  const begun = useRef(false);
  const begin = () => {
    if (begun.current) return;
    begun.current = true;
    setBegan(true);
    lookAt(line[0]);
  };
  useEffect(() => {
    if (pressed) begin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pressed]);

  const next = (list = line) => {
    setPast(past + 1);
    lookAt(list.at(past + 1));
    name.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  /** The last one whose photo was chosen: a second press that was already on its way does nothing. */
  const chose = useRef(-1);
  const use = async (chosen: Shown | File) => {
    if (!city || chose.current === past) return;
    chose.current = past;
    next();
    setSaving((all) => [...all, city.name]);
    const answer = await save(city, chosen).catch(() => OFFLINE);
    setSaving((all) => all.filter((_, i) => i !== all.indexOf(city.name)));
    if (typeof answer === "string") {
      goingTo.current = null;
      setLeaving(null);
      setLine((all) => [...all, city]);
      say({ error: `A foto de ${city.name} não foi salva. ${answer} A cidade volta no fim.` });
      return;
    }
    setReady((n) => n + 1);
    const done = coverDone(`Foto de ${city.name} salva.`, { of: "city", id: city.id }, answer);
    const undo = async () => {
      const problem = await done.undo!();
      if (problem === null) setReady((n) => n - 1);
      return problem;
    };
    const said: Done = { ...done, undo };
    if (goingTo.current) sayOn(goingTo.current, said);
    else say(said);
  };
  // One that failed after the last city went by is there now, and nobody pressed for it: it has a button of its own.
  const returned = began && city !== undefined && looked === null;

  useWaysOut(
    saving.length > 0,
    () => true,
    (then, to) => {
      const at = new URL(to);
      goingTo.current = at.pathname + at.search;
      setLeaving({ then });
      return true;
    },
  );
  useEffect(() => {
    if (leaving && saving.length === 0) leaving.then();
  }, [leaving, saving]);

  const left = line.length - past;
  const place = Math.min(total, total - left + 1);
  const shown = known.photos.at(known.at);
  const looking = known.said === "looking";
  const wait = saving.length > 0 ? `Guardando a foto de ${saving.join(" e ")}…` : null;
  const start = (
    <button type="button" onClick={() => (returned ? lookAt(city) : begin())} className={button.primary}>
      Buscar uma foto
    </button>
  );

  return (
    <>
      <DeskBar titled name="Fotos das cidades" back={<BackLink href={home}>Todas as cidades</BackLink>} />
      <div className="mx-auto flex w-full max-w-3xl grow flex-col gap-4">
        <div className="flex flex-col gap-2 phone:-mt-2">
          <div className="grid min-h-(--top) grid-cols-[1fr_auto_1fr] items-center gap-2">
            <IconButton href={home} name="Fechar" icon="close" className="-ml-3 desk:hidden" />
            <p className="col-start-2 text-label desk:col-start-1">{city ? `${place} de ${total}` : null}</p>
            <Link href={home} className={`relative col-start-3 justify-self-end phone:hidden ${button.tonal}`}>
              Fechar
              <LinkPending />
            </Link>
          </div>
          <Meter done={total - Math.min(left, total)} total={total} />
        </div>
        <p role="status" className="sr-only">
          {looking ? `Buscando uma foto de ${city?.name}.` : shown && known.said === null ? `Foto de ${city?.name} encontrada.` : ""}
        </p>
        {leaving && wait ? (
          <Notice kind="info" role="status">
            {wait} A página fecha em seguida.
          </Notice>
        ) : null}

        {city ? (
          <>
            <div className="flex flex-col gap-0.5 wrap-anywhere">
              <h1 ref={name} tabIndex={-1} className="fit-title-1/9 leading-tight outline-none">
                {city.name}
              </h1>
              <p className="text-muted">{[city.where, beginsHere(city.begins)].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="flex flex-col gap-1">
              <div className="relative">
                <Picture key={shown?.url ?? city.id} src={looking && !shown ? null : (shown?.url ?? null)} stand={city.stand} eager className={`aspect-[12/11] max-h-[50svh] w-full rounded-panel desk:aspect-video desk:max-h-[60svh] ${looking && shown ? "opacity-60" : ""}`} />
                {looking ? (
                  <span aria-hidden className="absolute inset-0 grid place-items-center">
                    <span className="flex items-center gap-2 rounded-full bg-night px-4 py-2 text-label text-on-night">
                      <Spinner /> Buscando uma foto…
                    </span>
                  </span>
                ) : !began || returned ? (
                  <span className="absolute inset-0 grid place-items-center">{start}</span>
                ) : null}
              </div>
              {known.said === "none" ? <p role="status">Não achei uma foto que possa ser usada.</p> : null}
              {known.said === "failed" ? (
                <Notice
                  kind="warning"
                  role="status"
                  action={
                    <button type="button" onClick={() => lookAt(city)} className={button.tonal}>
                      Tentar de novo
                    </button>
                  }
                >
                  Não consegui buscar uma foto agora.
                </Notice>
              ) : null}
              {shown ? (
                <div className="flex min-h-control flex-wrap items-center justify-between gap-x-3">
                  <p className="min-w-0 flex-1 basis-40 text-meta wrap-anywhere text-muted">{shown.credit}</p>
                  {known.photos.length > 1 || known.more !== null ? (
                    <button type="button" aria-disabled={looking} onClick={() => !looking && void ask(city, (of) => another(of, known), { ...known, said: "no answer" })} className={button.tonal}>
                      Ver outra
                    </button>
                  ) : null}
                </div>
              ) : null}
              {known.said === "no more" ? (
                <p role="status" className="text-label font-normal text-muted">
                  Não achei outra foto.
                </p>
              ) : null}
              {known.said === "no answer" ? (
                <p role="status" className="text-label font-normal text-muted">
                  Não consegui buscar outra agora.
                </p>
              ) : null}
            </div>
            <div className="mt-auto grid gap-2 desk:mt-0 desk:flex desk:flex-row-reverse desk:justify-start">
              {shown || looking ? (
                <button type="button" aria-disabled={!shown || looking} onClick={() => shown && !looking && void use(shown)} className={button.primary}>
                  Usar esta foto
                </button>
              ) : null}
              <div className="grid grid-cols-2 gap-2 desk:contents">
                <button type="button" onClick={() => file.current?.click()} className={button.tonal}>
                  Enviar uma nossa
                </button>
                <button type="button" onClick={() => next()} className={button.tonal}>
                  Pular
                </button>
              </div>
              <input
                ref={file}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  e.target.value = "";
                  if (chosen) void use(chosen);
                }}
              />
            </div>
          </>
        ) : (
          <div className="flex flex-col items-start gap-4 pt-4">
            <h1 ref={name} tabIndex={-1} role="status" className="fit-title-1/9 leading-tight outline-none">
              {wait ?? (total === 0 ? "Todas as cidades já têm foto." : readyWords(ready))}
            </h1>
            {wait ? null : (
              <Link href={home} className={`relative ${button.primary}`}>
                Voltar para Cidades
                <LinkPending />
              </Link>
            )}
          </div>
        )}
      </div>
    </>
  );
}
