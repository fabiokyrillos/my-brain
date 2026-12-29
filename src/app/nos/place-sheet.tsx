"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Badge } from "@/components/badge";
import { Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { useDrag } from "@/components/drag";
import { IconButton } from "@/components/icon-button";
import { LinkPending } from "@/components/link-pending";
import { Lost } from "@/components/lost";
import { Picture } from "@/components/picture";
import { goAway } from "@/components/dialog";
import { Grabber } from "@/components/sheet";
import { PHOTO_STAND, placeStand } from "@/components/stand";
import { counted } from "@/lib/text";
import type { Story } from "@/lib/us";
import type { PlaceKind } from "@/lib/vocab";
import { placeStory } from "./actions";
import { peekCard } from "@/components/surface";

/** What the map knows of a place before its pin is pressed. `pictured`: it has a small photo. */
export type Pin = { id: string; name: string; facts: string; kind: PlaceKind; wished: boolean; visits: number; pictured: boolean; latitude: number; longitude: number };

/** The story of one place, read when its pin is pressed and again whenever the page behind it is; undefined while it comes. */
function useStory({ id, visits }: { id?: string; visits?: number } = {}): [Story | null | "failed" | undefined, () => void] {
  const [read, setRead] = useState<{ id: string; story: Story | null | "failed" }>();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!id) return;
    let gone = false;
    const keep = (story: Story | null | "failed") => {
      if (!gone) setRead({ id, story });
    };
    placeStory(id).then(keep, () => keep("failed"));
    return () => {
      gone = true;
    };
  }, [id, visits, tries]);
  const again = () => {
    setRead(undefined);
    setTries(tries + 1);
  };
  return [id && read?.id === id ? read.story : undefined, again];
}

const wait = "block rounded-full bg-well";

/**
 * The sheet of a pin, beside the map and never over the whole of it: at the foot of a phone, at the right where there is
 * room. Not a dialog: the map stays in use. With several places at one pin, it lists them first.
 */
export function PlaceSheet({ pins, close }: { pins: Pin[]; close: () => void }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const pin = pins.length === 1 ? pins[0] : pins.find((p) => p.id === chosen);
  const [story, again] = useStory(pin);
  const told = story && story !== "failed" ? story : null;
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const box = useRef<HTMLElement>(null);
  const away = () => {
    if (box.current) goAway(box.current, close);
    return true;
  };
  useDrag(box, { on: true, away });
  // Every place it comes to show says its name first.
  useEffect(() => heading.current?.focus({ preventScroll: true }), [pin?.id]);

  return (
    <section
      aria-labelledby={id}
      ref={box}
      data-sheet
      data-peek
      className={`${peekCard} ${pin && pin.visits > 0 ? "narrow:h-[min(400px,55dvh)]" : "narrow:max-h-[min(400px,55dvh)]"}`}
    >
      <div data-grab className="flex shrink-0 touch-none flex-col wide:touch-auto">
        <Grabber className="wide:hidden" />
        <div className="flex items-start gap-3 py-2 pr-2 pl-4">
          <div className="flex min-w-0 flex-1 items-center gap-3 self-center pt-1">
            {pin ? <Picture key={pin.id} src={told?.photos[0] ?? null} stand={placeStand(pin.kind)} eager className="size-14 shrink-0 rounded-field" /> : null}
            <div className="flex min-w-0 flex-col wrap-anywhere">
              <h2 id={id} ref={heading} tabIndex={-1} className="line-clamp-2 outline-none">
                {pin ? pin.name : `${pins.length} lugares neste ponto`}
              </h2>
              {pin ? <p className="text-meta text-muted">{pin.facts}</p> : null}
            </div>
          </div>
          <IconButton name="Fechar" icon="close" onClick={away} />
        </div>
      </div>
      {pin ? (
        <PlaceStory pin={pin} story={story} again={again} back={pins.length > 1 ? () => setChosen(null) : undefined} />
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
          <Rows>
            {pins.map((p) => (
              <Row key={p.id} roomy picture={<Picture src={null} stand={placeStand(p.kind)} className="size-11 rounded-field" />} title={p.name} meta={p.facts} onPress={() => setChosen(p.id)} />
            ))}
          </Rows>
        </div>
      )}
    </section>
  );
}

/** The same under the line of the place, in the lists beside the map. */
export function StoryOf({ pin, close }: { pin: Pin; close: () => void }) {
  const [story, again] = useStory(pin);
  return (
    <section aria-label={`No mapa: ${pin.name}`} className="flex flex-col pt-1">
      <PlaceStory inline pin={pin} story={story} again={again} close={close} />
    </section>
  );
}

function PlaceStory({ pin, story, again, back, inline = false, close }: { pin: Pin; story: Story | null | "failed" | undefined; again: () => void; back?: () => void; inline?: boolean; close?: () => void }) {
  const href = `/nos?ver=lugares&lugar=${pin.id}`;
  const told = story && story !== "failed" ? story : null;
  const visits = told?.visits ?? pin.visits;
  return (
    <>
      <div className={`flex flex-col gap-2 ${inline ? "pb-2" : "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3"}`} aria-busy={story === undefined}>
        {story === null ? (
          <Empty>Esse lugar não existe mais.</Empty>
        ) : story === "failed" ? (
          <Lost what="Não consegui ler as visitas agora." pending={false} onRetry={again}>
            Elas estão guardadas.
          </Lost>
        ) : visits === 0 ? (
          <p>Ainda não fomos.</p>
        ) : (
          <>
            <div className="flex min-h-7 flex-wrap items-center gap-x-3">
              {told ? <p className="font-semibold">{[told.average && `média ${told.average}`, counted(visits, "visita", "visitas")].filter(Boolean).join(" · ")}</p> : <span aria-hidden className={`h-4 w-40 ${wait}`} />}
              {told?.wished ? <Badge>Quero ir</Badge> : null}
            </div>
            <Rows>
              {told
                ? told.last.map((v) => <Row key={v.id} title={v.day} meta={v.dishes ? <span className="block truncate">{v.dishes}</span> : null} trail={v.rating ? <span className="text-label">{v.rating}</span> : null} />)
                : Array.from({ length: Math.min(visits, 3) }, (_, i) => (
                    <li key={i} aria-hidden className="flex min-h-row flex-col justify-center gap-2 py-1">
                      <span className={`h-3 w-32 ${wait}`} />
                      <span className={`h-3 w-48 ${wait}`} />
                    </li>
                  ))}
            </Rows>
            {told ? null : (
              <p role="status" className="sr-only">
                Lendo as visitas…
              </p>
            )}
            {(told ? told.photos.length > 0 : pin.pictured) ? (
              <ul aria-label="Fotos" className="flex gap-1">
                {(told?.photos ?? [null]).map((src, i) => (
                  <li key={i} className="min-w-0 flex-1 max-w-14">
                    <Picture src={src} stand={PHOTO_STAND} eager className="aspect-square rounded-field" />
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        )}
      </div>
      {story === null ? null : (
        <div className={`flex shrink-0 flex-wrap items-center gap-2 ${inline ? "" : "border-t border-line px-4 py-2"}`}>
          <Link href={visits === 0 ? `${href}&registrar=1` : href} className={`relative ${button.primary}`}>
            {visits === 0 ? "Registrar visita" : "Abrir o lugar"}
            <LinkPending />
          </Link>
          {visits === 0 || visits > 3 ? (
            <Link href={href} className={`relative ${button.tonal}`}>
              {visits === 0 ? "Abrir o lugar" : `Ver as ${visits} visitas`}
              <LinkPending />
            </Link>
          ) : null}
          {back ? (
            <button type="button" onClick={back} className={button.tonal}>
              Outros daqui
            </button>
          ) : null}
          {close ? (
            <button type="button" onClick={close} className={button.tonal}>
              Fechar
            </button>
          ) : null}
        </div>
      )}
    </>
  );
}
