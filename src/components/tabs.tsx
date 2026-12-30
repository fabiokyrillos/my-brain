"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { pill } from "./button";
import { Icon, type IconName } from "./icons";
import { LinkPending } from "./link-pending";

export type Tab = { href: string; label: string; active: boolean };

/** The one in use is in view, even when it is the last of a line that does not fit. */
export function useInView(tabs: Pick<Tab, "label" | "active">[]) {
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

/** Which segment of a line had the thumb last, by the line's name: it may be another page that draws it now. */
const last = new Map<string, string>();

/** The thumb goes to the segment in use from the one before. The segment has its colour by itself, so that nothing depends on this. */
function useThumb(line: React.RefObject<HTMLElement | null>, label: string, tabs: Pick<Tab, "label" | "active">[]) {
  const active = tabs.findIndex((t) => t.active);
  const before = tabs.findIndex((t) => t.label === last.get(label));
  const name = tabs[active]?.label;
  useLayoutEffect(() => {
    if (!name) return;
    last.set(label, name);
    const [from, to] = [line.current?.children[before], line.current?.children[active]] as (HTMLElement | undefined)[];
    const thumb = to?.querySelector<HTMLElement>("[data-thumb]");
    if (!from || !to || !thumb || from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const motion = { duration: 240, easing: "cubic-bezier(0.2, 0, 0, 1)" };
    const at = (left: number, top: number, width: number, height: number) => ({ left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, opacity: 1 });
    to.animate([{ backgroundColor: "transparent" }, { backgroundColor: "transparent" }], motion);
    thumb.animate([at(from.offsetLeft - to.offsetLeft, from.offsetTop - to.offsetTop, from.offsetWidth, from.offsetHeight), at(0, 0, to.offsetWidth, to.offsetHeight)], motion);
    // Only a change of the one in use moves it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [label, name]);
}
const Thumb = () => <span aria-hidden data-thumb className="pointer-events-none absolute inset-0 -z-1 rounded-panel bg-night opacity-0" />;

/** As wide as each other where they fit; never cut nor out of sight: with large text what does not fit goes to a second row. */
const track = "relative flex max-w-full shrink-0 flex-wrap self-start rounded-panel bg-well p-1 narrow:w-full";
/** `low`: 36 px on a phone, where the edges of the track answer to the finger too. */
const segment = (on: boolean, whole = false, low = false) =>
  `press relative isolate inline-flex min-h-control flex-1 basis-0 items-center justify-center rounded-panel px-[min(0.5rem,2vw)] text-center text-label leading-tight outline-offset-[-2px]! wide:min-w-28 wide:px-4 ${low ? "phone:min-h-9 phone:after:absolute phone:after:inset-x-0 phone:after:-inset-y-1" : ""} ${whole ? "wide:whitespace-nowrap" : "min-w-max whitespace-nowrap"} ${on ? "bg-night text-on-night" : "text-muted"}`;

/** The views of one page, each with an address. On a phone they stay under the top bar, and nothing else does. `rail`: a computer has them there, and not on the page. `loose`: they go up with the page, which has something else that stays. */
export function Tabs({ label, tabs, rail = false, loose = false }: { label: string; tabs: Tab[]; rail?: boolean; loose?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState(1);
  useEffect(() => {
    const size = new ResizeObserver(() => {
      const [line, first] = [box.current?.firstElementChild, box.current?.querySelector("a")];
      if (line && first && first.offsetHeight > 0) setRows(Math.round((line.clientHeight - 8) / first.offsetHeight));
    });
    if (box.current) size.observe(box.current);
    return () => size.disconnect();
  }, []);
  // In more than one row, with large text, they would take the page.
  const up = loose || rows > 1;
  return (
    <div ref={box} data-still data-tabs={up ? undefined : ""} data-loose={up ? "" : undefined} className={`flex phone:-mx-(--gutter) phone:-mt-5 phone:-mb-1.5 phone:border-b phone:border-transparent phone:bg-paper phone:px-(--gutter) phone:py-1.5 ${rail ? "desk:hidden" : "desk:contents"} ${up ? "" : "z-strip phone:sticky phone:top-[calc(var(--top)+var(--safe-top))]"}`}>
      <Line label={label} tabs={tabs} current="page" />
    </div>
  );
}

/**
 * The second level of choice, under the tabs or inside a block. `stay`: it changes only its own block, down a page, which
 * does not go back to its top. `whole`: the options are too long for one line of a phone: their words take two lines, and
 * with large text each its own row. `low`: lower on a phone, on a screen whose list is what matters.
 */
export function Segments(of: { label: string; tabs: Tab[]; stay?: boolean; whole?: boolean; low?: boolean }) {
  return <Line {...of} current="true" />;
}

/** One track, with the option in use as a night thumb. `here`: the page has what each shows, and a press changes only the address. */
function Line({ label, tabs, stay = false, whole = false, low = false, here = false, go, current }: { label: string; tabs: Tab[]; stay?: boolean; whole?: boolean; low?: boolean; here?: boolean; go?: (then: () => void) => void; current: "page" | "true" }) {
  const line = useRef<HTMLElement>(null);
  useKept(line, tabs.find((t) => t.active)?.label);
  useThumb(line, label, tabs);
  return (
    <nav ref={line} aria-label={label} className={track}>
      {tabs.map((t) => (
        <Link key={t.label} href={t.href} prefetch={here ? false : ahead(t)} scroll={stay ? false : undefined} aria-current={t.active ? current : undefined} onClick={(e) => (here ? toHere(e, t, go) : press(t.label))} className={segment(t.active, whole, low)}>
          <Thumb />
          {t.label}
          {here ? null : <LinkPending />}
        </Link>
      ))}
    </nav>
  );
}

/** A press that changes only the address, which the page reads by itself: nothing is asked of the server, and "Voltar" undoes it. `go`: what is asked before it. */
function toHere(e: React.MouseEvent, t: Tab, go = (then: () => void) => then()) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (!t.active) go(() => window.history.pushState(null, "", t.href));
}

/** `Segments` whose choice only leaves out some of what the page has: it does not wait. `go`: what is asked before it changes, for what is open beside the list. */
export const SegmentLinks = (of: { label: string; tabs: Tab[]; low?: boolean; go?: (then: () => void) => void }) => <Line here {...of} current="true" />;

/** `Segments` inside a block whose parts are all on the page: a choice does not wait. `name`: its parameter in the address, which the first one leaves out. */
export function SegmentPanels({ label, name, panels }: { label: string; name: string; panels: { label: string; value: string; content: React.ReactNode }[] }) {
  const [path, params] = [usePathname(), useSearchParams()];
  const on = Math.max(panels.findIndex((p) => p.value === params.get(name)), 0);
  const href = (value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    return next.size > 0 ? `${path}?${next}` : path;
  };
  return (
    <>
      <Line here label={label} tabs={panels.map((p, i) => ({ href: href(p.value), label: p.label, active: i === on }))} current="true" />
      {panels.map((p, i) => (
        <div key={p.value} data-panel={p.value} className={i === on ? "flex min-w-0 flex-col gap-2" : "hidden"}>
          {p.content}
        </div>
      ))}
    </>
  );
}

/** The same inside a dialog, which has no address: each is a button, and `choose` is told which was pressed. Large text takes two lines. */
export function SegmentButtons({ label, options, choose }: { label: string; options: Pick<Tab, "label" | "active">[]; choose: (label: string) => void }) {
  const line = useRef<HTMLDivElement>(null);
  useThumb(line, label, options);
  return (
    <div ref={line} role="group" aria-label={label} className={track}>
      {options.map((o) => (
        <button key={o.label} type="button" aria-pressed={o.active} onClick={() => choose(o.label)} className={segment(o.active, true)}>
          <Thumb />
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The same for two ways to see one list, beside its heading: each is only an icon, with its name for who does not see it. */
export function IconSegments({ label, options, choose, ref }: { label: string; options: (Pick<Tab, "label" | "active"> & { icon: IconName })[]; choose: (label: string) => void; ref: React.RefObject<HTMLDivElement | null> }) {
  useThumb(ref, label, options);
  return (
    <div ref={ref} role="group" aria-label={label} className="relative flex shrink-0 rounded-panel bg-well p-1">
      {options.map((o) => (
        <button key={o.label} type="button" aria-label={o.label} title={o.label} aria-pressed={o.active} onClick={() => choose(o.label)} className={`press relative isolate grid h-control w-12 place-items-center rounded-panel outline-offset-[-2px]! desk:w-10 ${o.active ? "bg-night text-on-night" : "text-muted"}`}>
          <Thumb />
          <Icon name={o.icon} size={20} />
        </button>
      ))}
    </div>
  );
}

/**
 * The groups of what a page shows, as a legend and a filter at once: pills with the colour of each (`mark`), its name and
 * how many it holds. A press changes only the address, which the page reads by itself: nothing is asked of the server,
 * and "Voltar" undoes it. In one line that scrolls sideways, or in as many as it takes on a computer.
 */
export function Chips({ label, chips }: { label: string; chips: (Tab & { count?: number; mark?: React.ReactNode })[] }) {
  return (
    <nav ref={useInView(chips)} aria-label={label} className={`${chipLine} wide:mx-0 wide:flex-wrap wide:px-0`}>
      {chips.map((c) => (
        <Link key={c.label} href={c.href} prefetch={false} aria-current={c.active ? "true" : undefined} onClick={(e) => toHere(e, c)} className={`${pill(c.active)} gap-2 whitespace-nowrap`}>
          {c.mark}
          {c.label}
          {c.count ? <span className={c.active ? "" : "text-muted"}>{c.count}</span> : null}
        </Link>
      ))}
    </nav>
  );
}
/** A line of pills that goes past both margins of a phone. */
export const chipLine = "relative -mx-(--gutter) flex shrink-0 gap-2 overflow-x-auto px-(--gutter) py-1 [scrollbar-width:none]";
