"use client";

import Link from "next/link";
import { Suspense, useLayoutEffect, useRef, useState } from "react";
import { areaOf, isInside } from "@/lib/areas";
import { buttonName } from "@/lib/talk";
import { type Act, useActs } from "./acts";
import { useAreaPages } from "./area-pages";
import { InBar, Step } from "./back-link";
import { Bell } from "./bell";
import { ButtonIcon, button } from "./button";
import { Dots } from "./dots";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";
import { useScrolled } from "./scrolled";
import { Opener } from "./sheet";
import { useTalk } from "./shell";
import { Trailing } from "./top-bar";

export type DeskHead = {
  /** The period that the page is about, with its control. */
  period?: React.ReactNode;
  /** The part of the thing that is shown, after its name, which then leads to the whole (`href`). */
  part?: { label: string; href: string };
  /** The page has its own `<h1>` in its content, and the name here is none. */
  titled?: boolean;
  /** Only where the page has no room for two columns: beside the other column there is one already. */
  narrow?: boolean;
};

/**
 * What the bar leaves out while it has no room, one step after the other: the mark of the period says less (`data-tight`),
 * so that the actions stay in view; if that is not enough they go into the "⋯" (`data-full`), and the mark says all of it
 * again where it can; then it and "Conversa" are only their icons (`data-least`). After that the names are cut. All of it is
 * on the page from the start, and is measured before it is seen.
 */
const STEPS = [[], ["data-tight"], ["data-full"], ["data-full", "data-tight"], ["data-full", "data-tight", "data-least"]];
const MARKS = STEPS[STEPS.length - 1];

function useRoom(bar: React.RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const line = bar.current;
    if (!line) return;
    const passed = () => line.lastElementChild!.getBoundingClientRect().right > line.getBoundingClientRect().right - parseFloat(getComputedStyle(line).paddingRight) + 0.5;
    const fit = () => {
      if (line.offsetWidth === 0) return;
      line.toggleAttribute("data-measure", true);
      for (const step of STEPS) {
        for (const mark of MARKS) line.toggleAttribute(mark, step.includes(mark));
        if (!passed()) break;
      }
      line.removeAttribute("data-measure");
    };
    fit();
    const [size, words] = [new ResizeObserver(fit), new MutationObserver(fit)];
    size.observe(line);
    words.observe(line, { childList: true, characterData: true, subtree: true });
    document.fonts.ready.then(fit);
    return () => {
      size.disconnect();
      words.disconnect();
    };
  }, [bar]);
}

/**
 * The top of a page on a computer, always in view: where the person is, the period of the page, what can be done on it,
 * what waits for a decision and the conversation. A phone has each of these in its own place.
 */
export function DeskBar({ name, back, more = [], period, part, titled = false, narrow = false }: DeskHead & { name: React.ReactNode; back?: React.ReactNode; more?: Act[] }) {
  const bar = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [main] = useActs("main", "desk");
  const acts = [...more, ...useActs("more")];
  useScrolled((y) => setScrolled(y > 0));
  useRoom(bar);
  const Name = titled ? "p" : "h1";
  return (
    <div
      ref={bar}
      data-desk
      data-still="top"
      className={`group/bar sticky top-0 z-strip -mx-(--gutter) hidden h-(--top) shrink-0 items-center gap-2 overflow-x-clip border-b bg-paper px-(--gutter) whitespace-nowrap desk:flex ${narrow ? "wide:hidden" : ""} ${scrolled ? "border-line" : "border-transparent"}`}
    >
      <div className="flex min-w-0 items-center gap-1.5 group-data-measure/bar:shrink-0">
        <InBar.Provider value="arrow">{back}</InBar.Provider>
        <Suspense>
          <AreaStep name={name} />
        </Suspense>
        <InBar.Provider value="step">{back}</InBar.Provider>
        <Name title={typeof name === "string" ? name : undefined} className="max-w-96 min-w-0 truncate font-display text-title-1 font-extrabold group-data-measure/bar:max-w-56 group-data-measure/bar:shrink-0">
          {part ? (
            <Link href={part.href} className="press rounded-tag hover:underline">
              {name}
            </Link>
          ) : (
            name
          )}
        </Name>
        {part ? (
          <>
            <Icon name="right" size={14} className="text-muted" />
            <span className="shrink-0 text-body font-semibold">{part.label}</span>
          </>
        ) : null}
      </div>
      {period ? <div className="flex min-w-0 items-center gap-2 pl-2 group-data-measure/bar:shrink-0">{period}</div> : null}
      <div className="ml-auto flex shrink-0 items-center gap-2 pl-2">
        {acts.length > 0 ? (
          <>
            <div className="flex gap-2 group-data-full/bar:hidden">
              {acts.map((act) => (
                <Do key={act.label} act={act} look={button.tonal} />
              ))}
            </div>
            <div className="hidden group-data-full/bar:block">
              <Trailing acts={acts} edge />
            </div>
          </>
        ) : null}
        {main ? <Do key={main.label} act={main} look={`${button.primary} min-h-field!`} icon /> : null}
        <Bell bar className="size-field!" />
        <TalkButton />
      </div>
    </div>
  );
}

/** The area that a deeper page is in, the first step of the way to it. */
function AreaStep({ name }: { name: React.ReactNode }) {
  const { path, asks, pages } = useAreaPages();
  const area = areaOf(path);
  return area && area.label !== name && isInside(path, asks) ? <Step href={pages[0]?.href ?? area.href}>{area.label}</Step> : null;
}

/** An action of the page, with its whole name. */
function Do({ act, look, icon = false }: { act: Act; look: string; icon?: boolean }) {
  const face = (
    <>
      {icon ? (
        <span className="contents group-data-least/bar:hidden">
          <ButtonIcon name="plus" />
        </span>
      ) : null}
      {act.label}
    </>
  );
  if (act.panel)
    return (
      <Opener menu label={act.label} look="tonal">
        {act.panel}
      </Opener>
    );
  const own = `relative shrink-0 whitespace-nowrap ${look}`;
  return act.href !== undefined ? (
    <Link href={act.href} id={act.id} scroll={act.scroll} {...act.mark} className={own}>
      {face}
      <LinkPending />
    </Link>
  ) : (
    <button type="button" aria-haspopup="dialog" onClick={(e) => act.show?.(e.currentTarget)} className={own}>
      {face}
    </button>
  );
}

/** Opens the conversation at the side of the page, and closes it. */
function TalkButton() {
  const { open, close, gone, shown, working, news, unseen } = useTalk();
  const own = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const button = own.current;
    // Still on the page at this moment, and gone with it right after.
    return () => {
      if (button && button === document.activeElement) gone();
    };
  }, [gone]);
  return (
    <button
      ref={own}
      type="button"
      data-talks
      aria-pressed={shown}
      aria-label={buttonName(unseen, working, "Conversa")}
      aria-keyshortcuts="Control+J Meta+J"
      title="Conversa (Ctrl + J)"
      onClick={(e) => (shown && !news ? close() : open({ to: news ? "read" : "write", from: e.currentTarget }))}
      className={`relative ${button.secondary} min-h-field! px-3! aria-pressed:bg-well`}
    >
      {working ? <Dots dot="size-1" className="w-4.5 justify-center gap-0.5!" /> : <Icon name="talk" size={18} />}
      <span className="group-data-least/bar:hidden">Conversa</span>
      {news ? <span aria-hidden data-news className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-sun ring-2 ring-night" /> : null}
    </button>
  );
}
