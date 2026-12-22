"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Badge } from "@/components/badge";
import { Empty } from "@/components/block";
import { button } from "@/components/button";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { Picture } from "@/components/picture";
import { PHOTO_STAND, placeStand } from "@/components/stand";
import { counted } from "@/lib/text";
import type { Story } from "@/lib/us";
import type { PlaceKind } from "@/lib/vocab";
import { placeStory } from "./actions";

/** What the map knows of a place before its pin is pressed. `pictured`: it has a small photo. */
export type Pin = { id: string; name: string; facts: string; kind: PlaceKind; wished: boolean; visits: number; pictured: boolean; latitude: number; longitude: number };

/** The story of one place, read when its pin is pressed and again whenever the page behind it is; undefined while it comes. */
function useStory(pin: Pin | undefined): Story | null | "failed" | undefined {
  const [read, setRead] = useState<{ id: string; story: Story | null | "failed" }>();
  useEffect(() => {
    if (!pin) return;
    let gone = false;
    const keep = (story: Story | null | "failed") => {
      if (!gone) setRead({ id: pin.id, story });
    };
    placeStory(pin.id).then(keep, () => keep("failed"));
    return () => {
      gone = true;
    };
  }, [pin]);
  return pin && read?.id === pin.id ? read.story : undefined;
}

const round = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full";
const wait = "block rounded-full bg-line";

/**
 * The sheet of a pin, beside the map and never over the whole of it: at the foot of a phone, at the right where there is
 * room. Not a dialog: the map stays in use. With several places at one pin, it lists them first.
 */
export function PlaceSheet({ pins, close }: { pins: Pin[]; close: () => void }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const pin = pins.length === 1 ? pins[0] : pins.find((p) => p.id === chosen);
  const story = useStory(pin);
  const told = story && story !== "failed" ? story : null;
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  // Every place it comes to show says its name first.
  useEffect(() => heading.current?.focus({ preventScroll: true }), [pin?.id]);

  return (
    <section
      aria-labelledby={id}
      data-sheet
      className={`narrow:sticky narrow:bottom-(--bar) narrow:z-2 narrow:-mx-(--gutter) narrow:rounded-t-block narrow:border-t narrow:shadow-[0_-8px_24px_rgb(27_27_31/0.12)] narrow:transition-transform narrow:duration-240 narrow:ease-out narrow:starting:translate-y-full wide:w-90 wide:rounded-card wide:border flex shrink-0 flex-col overflow-hidden border-line bg-white ${pin && pin.visits > 0 ? "narrow:h-[min(400px,55dvh)]" : "narrow:max-h-[min(400px,55dvh)]"}`}
    >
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
        <button type="button" aria-label="Fechar" onClick={close} className={round}>
          <Icon name="close" />
        </button>
      </div>
      {pin ? (
        <PlaceStory pin={pin} story={story} back={pins.length > 1 ? () => setChosen(null) : undefined} />
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto px-4 pb-3">
          {pins.map((p) => (
            <li key={p.id} className="relative flex items-center gap-3 py-2">
              <Picture src={null} stand={placeStand(p.kind)} className="size-11 shrink-0 rounded-field" />
              <div className="flex min-w-0 flex-1 flex-col wrap-anywhere">
                <button type="button" onClick={() => setChosen(p.id)} className="cursor-pointer text-left font-semibold after:absolute after:inset-0">
                  {p.name}
                </button>
                <span className="text-meta text-muted">{p.facts}</span>
              </div>
              <Icon name="right" size={18} className="shrink-0 text-muted" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PlaceStory({ pin, story, back }: { pin: Pin; story: Story | null | "failed" | undefined; back?: () => void }) {
  const href = `/nos?ver=lugares&lugar=${pin.id}`;
  const told = story && story !== "failed" ? story : null;
  const visits = told?.visits ?? pin.visits;
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-4 pb-3" aria-busy={story === undefined}>
        {story === null || story === "failed" ? (
          <Empty>{story === null ? "Esse lugar não existe mais." : "Não consegui ler as visitas agora. Feche e toque no pino de novo."}</Empty>
        ) : visits === 0 ? (
          <p>Ainda não fomos.</p>
        ) : (
          <>
            <div className="flex min-h-7 flex-wrap items-center gap-x-3">
              {told ? <p className="font-bold">{[told.average && `média ${told.average}`, counted(visits, "visita", "visitas")].filter(Boolean).join(" · ")}</p> : <span aria-hidden className={`h-4 w-40 ${wait}`} />}
              {told?.wished ? <Badge look="card">Quero ir</Badge> : null}
            </div>
            <ul className="divide-y divide-line">
              {told
                ? told.last.map((v) => (
                    <li key={v.id} className="flex min-h-13 flex-col justify-center py-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                        {v.day}
                        {v.rating ? <span className="text-label">{v.rating}</span> : null}
                      </span>
                      {v.dishes ? <span className="truncate text-meta text-muted">{v.dishes}</span> : null}
                    </li>
                  ))
                : Array.from({ length: Math.min(visits, 3) }, (_, i) => (
                    <li key={i} aria-hidden className="flex min-h-13 flex-col justify-center gap-2 py-1">
                      <span className={`h-3 w-32 ${wait}`} />
                      <span className={`h-3 w-48 ${wait}`} />
                    </li>
                  ))}
            </ul>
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
        <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2">
          <Link href={visits === 0 ? `${href}&registrar=1` : href} className={`relative ${button.primary}`}>
            {visits === 0 ? "Registrar visita" : "Abrir o lugar"}
            <LinkPending />
          </Link>
          {visits === 0 || visits > 3 ? (
            <Link href={href} className={`relative ${button.text}`}>
              {visits === 0 ? "Abrir o lugar" : `Ver as ${visits} visitas`}
              <LinkPending />
            </Link>
          ) : null}
          {back ? (
            <button type="button" onClick={back} className={`cursor-pointer ${button.text}`}>
              Outros daqui
            </button>
          ) : null}
        </div>
      )}
    </>
  );
}
