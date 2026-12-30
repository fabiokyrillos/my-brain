"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { type Act, useActs } from "./acts";
import { InBar } from "./back-link";
import { Tally } from "./badge";
import { Bell } from "./bell";
import { button } from "./button";
import { DeskBar, type DeskHead } from "./desk-bar";
import { IconButton } from "./icon-button";
import { LinkPending } from "./link-pending";
import { inPlace } from "./over";
import { useScrolled } from "./scrolled";
import { useSay } from "./done-line";
import { Closing, Sheet, sheetBody, useSheet } from "./sheet";

type Head = { name: React.ReactNode; passed?: React.ReactNode; back?: React.ReactNode; root?: boolean; more?: Act[]; over?: boolean };

/** The top of a page, which stays: 44 px on a phone, 56 on a computer (`DeskBar`). `more`: the secondary actions that are in it from the start. `passed`: what that of a phone says once the name has gone up, when it is not the name. `over`: on a phone it stands on the photo of the head, each control on a round of its own, until that has gone up. */
export function TopBar({ name, passed = name, back, root, more = [], over, ...desk }: Head & DeskHead) {
  return (
    <>
      <PhoneBar name={passed} back={back} root={root} more={more} over={over} />
      <DeskBar name={name} back={back} more={more} {...desk} />
    </>
  );
}

/**
 * On a phone: the way back of a deeper screen at the left, one control at the right, and, once the large name has gone up
 * behind it, the name and a ground. It takes no room of the page: the head stands in the same line, so nothing moves when
 * the ground comes.
 */
function PhoneBar({ name, back, root, more = [], over = false }: Head) {
  const bar = useRef<HTMLDivElement>(null);
  const [named, setNamed] = useState(false);
  /** Something other than the name is behind it. */
  const [ground, setGround] = useState(false);
  const acts = [...more, ...useActs("more", "phone")].filter((act) => !act.desk);
  const later = useActs("bar");
  useScrolled((y) => {
    if (!bar.current?.checkVisibility()) return;
    const title = [...document.querySelectorAll<HTMLElement>("#conteudo h1")].find((h) => h.checkVisibility());
    const [box, foot] = [title?.getBoundingClientRect(), bar.current.getBoundingClientRect().bottom];
    // What comes after the name would pass under the controls: the ground comes right before it.
    const past = y > 0 && (!box || box.bottom <= foot - 12);
    setNamed(past);
    // A name that is not in this line has things over it, which go up first; but a photo, which goes up under the controls.
    setGround(past || (!over && y > 8 && box !== undefined && box.top + y > bar.current.offsetHeight + 8));
  });
  return (
    <div
      ref={bar}
      data-top
      data-still="top"
      data-ground={ground ? "" : undefined}
      className="pointer-events-none sticky top-0 z-strip -mx-(--gutter) -mt-(--safe-top) mb-[calc(-1*(var(--top)+var(--gap,1.5rem)))] flex h-[calc(var(--top)+var(--safe-top))] shrink-0 items-center gap-1 px-(--gutter) pt-(--safe-top) *:pointer-events-auto data-ground:pointer-events-auto data-ground:bg-paper desk:hidden"
    >
      <InBar.Provider value={!over ? "phone" : ground ? "passed" : "over"}>{back}</InBar.Provider>
      <p aria-hidden className={`pointer-events-none! min-w-0 flex-1 truncate fit-title-3/6 leading-tight font-bold transition-opacity duration-fast ${named ? "" : "opacity-0"}`}>
        {name}
      </p>
      {named && later.length > 0 ? (
        <div className="-mr-1 flex shrink-0">
          {later.map((act) =>
            act.icon && act.show ? (
              <IconButton key={act.icon} look="bar" icon={act.icon} size={20} name={act.label} aria-haspopup={act.goes ? undefined : "dialog"} onClick={(e) => act.show(e.currentTarget)}>
                <Tally n={act.count ?? 0} className="absolute top-0 right-0 leading-none ring-2 ring-paper" />
              </IconButton>
            ) : null,
          )}
        </div>
      ) : acts.length > 0 ? (
        <Trailing acts={acts} look={ground ? "bare" : over ? "over" : root ? "raised" : "bare"} edge={root} photo={over} />
      ) : root ? (
        // The one in the head has gone up with it.
        <div className={named ? "-mr-2" : "-mr-2 invisible"}>
          <Bell bar />
        </div>
      ) : null}
    </div>
  );
}

/** One control: what there is to do, when it is one thing with an icon of its own, or "⋯" and all of it in a sheet, what holds more than one thing (`panel`) after the others. */
export function Trailing({ acts, look = "bare", edge = false, photo = false }: { acts: Act[]; look?: "bare" | "raised" | "over"; edge?: boolean; /** On a page whose head is a photo: one place, over it and after it. */ photo?: boolean }) {
  const { open, opener, show, closed } = useSheet();
  const say = useSay();
  const [only] = acts;
  const name = acts.length === 1 && only.panel ? only.label : "Mais ações";
  // On a root page it is in line with the round buttons beside it.
  const place = edge ? "" : photo ? "-mr-1" : "-mr-2";
  if (acts.length === 1 && only.icon && only.show) return <IconButton look={look} icon={only.icon} name={only.label} aria-haspopup="dialog" onClick={(e) => only.show(e.currentTarget)} className={place} />;
  return (
    <>
      <IconButton look={look} icon="more" name={name} aria-haspopup="dialog" onClick={(e) => show(e.currentTarget)} className={place} />
      {open ? (
        <Sheet title={name} size="fit" closed={closed} opener={opener}>
          <div className={sheetBody}>
            {acts.map((act) =>
              act.href !== undefined ? (
                <Link key={act.label} href={act.href} scroll={act.scroll} className={`relative ${button.secondary}`}>
                  {act.label}
                  <LinkPending />
                </Link>
              ) : act.panel ? null : (
                <button key={act.label} type="button" aria-haspopup="dialog" onClick={() => inPlace((from) => act.show?.(from ?? document.body))} className={button.secondary}>
                  {act.label}
                </button>
              ),
            )}
            {acts.map((act) =>
              act.panel ? (
                <section key={act.label} aria-label={act.label}>
                  {acts.length > 1 ? <h3>{act.label}</h3> : null}
                  <Closing said={say}>{act.panel}</Closing>
                </section>
              ) : null,
            )}
          </div>
        </Sheet>
      ) : null}
    </>
  );
}
