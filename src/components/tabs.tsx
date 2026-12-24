"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { pill } from "./button";
import { LinkPending } from "./link-pending";

export type Tab = { href: string; label: string; active: boolean };

/** The one in use is in view, even when it is the last of a line that does not fit. */
function useInView(tabs: Pick<Tab, "label" | "active">[]) {
  const line = useRef<HTMLElement>(null);
  const active = tabs.find((t) => t.active)?.label;
  useEffect(() => {
    const on = line.current?.querySelector<HTMLElement>("[aria-current]");
    if (line.current && on) line.current.scrollLeft = on.offsetLeft - (line.current.clientWidth - on.offsetWidth) / 2;
  }, [active]);
  return line;
}

/** The one in use leads to where the person is: there is nothing to fetch ahead, and the browser would keep that request open. */
const ahead = (t: Tab) => (t.active ? false : undefined);

/** The tab just pressed, until the person does something else. */
let pressed: string | null = null;
const forget = () => {
  pressed = null;
  for (const act of ["keydown", "pointerdown"]) document.removeEventListener(act, forget, true);
};
const press = (label: string) => {
  pressed = label;
  for (const act of ["keydown", "pointerdown"]) document.addEventListener(act, forget, true);
};

/** Tabs that are pages, and segments that are parts of one, are drawn again by the one they lead to, and by what stands there while it comes: the focus stays on the tab that was pressed. */
function useKept(line: React.RefObject<HTMLElement | null>, active?: string) {
  useEffect(() => {
    if (active && pressed === active && document.activeElement === document.body) line.current?.querySelector<HTMLElement>("[aria-current]")?.focus({ preventScroll: true });
  }, [line, active]);
}

/** The views of one page: links, in one line that scrolls sideways when it does not fit. */
export function Tabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  const line = useInView(tabs);
  useKept(line, tabs.find((t) => t.active)?.label);
  return (
    <nav ref={line} aria-label={label} className="relative -mx-(--gutter) flex shrink-0 gap-2 overflow-x-auto px-(--gutter) py-1 [scrollbar-width:none]">
      {tabs.map((t) => (
        <Link key={t.label} href={t.href} prefetch={ahead(t)} aria-current={t.active ? "page" : undefined} onClick={() => press(t.label)} className={`${pill(t.active)} whitespace-nowrap`}>
          {t.label}
          <LinkPending />
        </Link>
      ))}
    </nav>
  );
}

const track = "relative flex max-w-full shrink-0 self-start overflow-x-auto rounded-full bg-surface p-1 [scrollbar-width:none] narrow:w-full in-[section]:bg-line";
const segment = (on: boolean) => `relative inline-flex min-h-11 grow items-center justify-center rounded-full text-label outline-offset-[-2px]! wide:min-w-28 ${on ? "bg-white font-bold" : "text-muted"}`;

/**
 * The second level of choice, under the tabs or inside a block: one track, with the option in use as a white pill. `stay`:
 * it changes only its own block, down a page, which does not go back to its top. `whole`: the options are too long for one
 * line of a phone, and none may be out of sight: their words take two lines, and with large text each its own row.
 */
export function Segments({ label, tabs, stay = false, whole = false }: { label: string; tabs: Tab[]; stay?: boolean; whole?: boolean }) {
  const line = useInView(tabs);
  useKept(line, tabs.find((t) => t.active)?.label);
  return (
    <nav ref={line} aria-label={label} className={`${track} ${whole ? "flex-wrap rounded-[1.625rem]!" : ""}`}>
      {tabs.map((t) => (
        <Link
          key={t.label}
          href={t.href}
          prefetch={ahead(t)}
          scroll={stay ? false : undefined}
          aria-current={t.active ? "true" : undefined}
          onClick={() => press(t.label)}
          className={`${whole ? "basis-0 px-2 text-center leading-tight wide:px-4 wide:whitespace-nowrap" : "shrink-0 px-4 whitespace-nowrap"} ${segment(t.active)}`}
        >
          {t.label}
          <LinkPending />
        </Link>
      ))}
    </nav>
  );
}

/** The same inside a dialog, which has no address: each is a button, and `choose` is told which was pressed. Large text takes two lines. */
export function SegmentButtons({ label, options, choose }: { label: string; options: Pick<Tab, "label" | "active">[]; choose: (label: string) => void }) {
  return (
    <div role="group" aria-label={label} className={track}>
      {options.map((o) => (
        <button key={o.label} type="button" aria-pressed={o.active} onClick={() => choose(o.label)} className={`cursor-pointer px-[min(1rem,4vw)] leading-tight ${segment(o.active)}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * The groups of what a page shows, as a legend and a filter at once: pills with the colour of each (`mark`), its name and
 * how many it holds. A press changes only the address, which the page reads by itself: nothing is asked of the server,
 * and "Voltar" undoes it. In one line that scrolls sideways, or in as many as it takes on a computer. `ask`: a list that
 * only the server has whole: each is a link, and they stay in one line everywhere.
 */
export function Chips({ label, chips, ask = false }: { label: string; chips: (Tab & { count?: number; mark?: React.ReactNode })[]; ask?: boolean }) {
  return (
    <nav
      ref={useInView(chips)}
      aria-label={label}
      className={`relative -mx-(--gutter) flex shrink-0 gap-2 overflow-x-auto px-(--gutter) py-1 [scrollbar-width:none] ${ask ? "wide:-mx-1 wide:px-1 pointer-fine:[scrollbar-width:thin]" : "wide:mx-0 wide:flex-wrap wide:px-0"}`}
    >
      {chips.map((c) => (
        <Link
          key={c.label}
          href={c.href}
          prefetch={false}
          scroll={ask ? false : undefined}
          aria-current={c.active ? "true" : undefined}
          onClick={(e) => {
            if (ask || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            if (!c.active) window.history.pushState(null, "", c.href);
          }}
          className={`${pill(c.active)} gap-2 whitespace-nowrap`}
        >
          {c.mark}
          {c.label}
          {c.count ? <span className={c.active ? "" : "text-muted"}>{c.count}</span> : null}
          {ask ? <LinkPending /> : null}
        </Link>
      ))}
    </nav>
  );
}
