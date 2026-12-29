"use client";

import { useEffect, useRef, useState } from "react";
import { openLabel } from "@/lib/folds";
import { button } from "./button";
import { lineAmount } from "./amount-row";
import { type Done, useSay } from "./done-line";
import { Icon } from "./icons";
import { Saved, useSaved } from "./saved";

/** The rest of a list, and a label that begins with "Ver", have their pair; any other says what it reads when open. */
type FoldLabel = { label: string; rest: true; less?: undefined } | { label: `Ver ${string}`; rest?: undefined; less?: string } | { label: string; rest?: undefined; less: string };

function shutByEscape(e: React.KeyboardEvent<HTMLDetailsElement>) {
  if (e.key !== "Escape" || !e.currentTarget.open) return;
  e.stopPropagation();
  e.currentTarget.open = false;
  e.currentTarget.querySelector("summary")?.focus();
}

/** Beside a longer column, a side that stays in view moves up as it grows: what was pressed is kept where it was. */
function keepPlace(e: React.MouseEvent<HTMLElement>) {
  const line = e.currentTarget;
  const top = line.getBoundingClientRect().top;
  requestAnimationFrame(() => window.scrollBy({ top: line.getBoundingClientRect().top - top, behavior: "instant" }));
}

/** A total as one line of a list, which opens in place the lines it is made of: its name, how many they are, in words, and the amount. */
export function RowFold({ title, of, amount, tone = "", children }: { title: string; of: string; amount: string; tone?: string; children: React.ReactNode }) {
  return (
    <details className="group/row under-top" onKeyDown={shutByEscape}>
      <summary onClick={keepPlace} className="press flex min-h-row cursor-pointer list-none flex-wrap items-center gap-x-3 rounded-field py-1 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 basis-24 flex-col wrap-anywhere">
          {title}
          <span className="text-meta text-muted group-open/row:hidden">{of}</span>
          <span className="hidden text-meta text-muted group-open/row:inline">{openLabel(of, { rest: true })}</span>
        </span>
        <span className={`ml-auto flex shrink-0 items-center gap-1 font-semibold whitespace-nowrap ${lineAmount}`}>
          <span className={tone}>{amount}</span>
          <Icon name="down" size={18} className="text-muted transition-transform duration-fast group-open/row:rotate-180" />
        </span>
      </summary>
      {children}
    </details>
  );
}

/** A part of a page that is closed to begin with: its heading, how many things it holds, and an arrow, in one line. `open`: it asks for something, and is open from the start. `turned`: told when it is opened or closed. */
export function GroupFold({ title, count, open = false, turned, children }: { title: string; count: React.ReactNode; open?: boolean; turned?: (open: boolean) => void; children: React.ReactNode }) {
  const [first] = useState(open);
  return (
    <details open={first} className="group/part under-top border-t border-line" onKeyDown={shutByEscape} onToggle={(e) => turned?.(e.currentTarget.open)}>
      <summary onClick={keepPlace} className="press flex min-h-row list-none items-center gap-3 rounded-field py-1 [&::-webkit-details-marker]:hidden">
        <h2 className="min-w-0 flex-1 text-title-3">{title}</h2>
        <span className="flex shrink-0 items-center gap-1 text-label text-muted">
          {count}
          <Icon name="down" size={18} className="transition-transform duration-fast group-open/part:rotate-180" />
        </span>
      </summary>
      {children}
    </details>
  );
}

/** The mark of a person: the first letter of their name, and the name for a screen reader. Null: nobody is said to have done it. */
export const Initial = ({ name }: { name: string | null }) => (
  <span className="relative grid size-6 shrink-0 place-items-center rounded-full bg-well text-meta font-bold uppercase desk:size-5.5">
    <span aria-hidden>{name ? [...name][0] : "?"}</span>
    <span className="sr-only">{name ?? "sem autor"}</span>
  </span>
);

/** What a person did in a day, as one line that is cut at its end: the day, who, and the things. It opens them in place, each whole. */
export function DayFold({ day, name, words, children }: { day: string; name: string | null; words: string; children: React.ReactNode }) {
  return (
    <details className="group/part under-top" onKeyDown={shutByEscape}>
      <summary onClick={keepPlace} className="press flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-field py-1 desk:min-h-row [&::-webkit-details-marker]:hidden">
        <span className="min-w-16 shrink-0 text-label font-normal text-muted">{day}</span>
        <Initial name={name} />
        <span className="min-w-0 flex-1 truncate group-open/part:invisible">{words}</span>
        <Icon name="down" size={18} className="shrink-0 text-muted transition-transform duration-fast group-open/part:rotate-180" />
      </summary>
      {children}
    </details>
  );
}

/** What is with another person, as one line under what is of the one who looks: who, how many things, and an arrow. It opens them in place, and is closed to begin with. */
export function PersonFold({ name, of, children }: { name: string; of: string; children: React.ReactNode }) {
  return (
    <details className="group/part -mt-1 under-top" onKeyDown={shutByEscape}>
      <summary onClick={keepPlace} className="press flex min-h-row cursor-pointer list-none items-center gap-1 rounded-field py-1 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="-ml-2 grid w-11 shrink-0 place-items-center desk:w-9">
          <span className="grid size-7 place-items-center rounded-full bg-well text-meta font-bold uppercase desk:size-5.5">{[...name][0]}</span>
        </span>
        <span className="min-w-0 flex-1 wrap-anywhere">
          <span className="font-semibold">Com {name}</span> <span className="text-muted">{of}</span>
        </span>
        <span className="grid size-icon shrink-0 place-items-center">
          <Icon name="down" size={18} className="text-muted transition-transform duration-fast group-open/part:rotate-180" />
        </span>
      </summary>
      {children}
    </details>
  );
}

/** One line of small type that opens the line that goes with it. `one`: of all those of this name on a page, one is open at a time. */
export function LineFold({ one, line, children }: { one: string; line: React.ReactNode; children: React.ReactNode }) {
  return (
    // A finger has its 44 px, of which the lines beside it share the edges, where there are no words.
    <details name={one} className="group/line -my-1.5 under-top fit-meta/4.75 leading-snug desk:-my-1" onKeyDown={shutByEscape}>
      <summary onClick={keepPlace} className="flex min-h-control list-none items-center gap-1 rounded-field [&::-webkit-details-marker]:hidden">
        {line}
        <Icon name="down" size={14} className="ml-auto text-muted transition-transform duration-fast group-open/line:rotate-180" />
      </summary>
      <p className="-mt-1.5 pb-2.5 pl-5 text-muted">{children}</p>
    </details>
  );
}

const Brief = ({ brief, children }: { brief: string; children: React.ReactNode }) => (
  <>
    <span aria-hidden className="broad:hidden phone:hidden">
      {brief}
    </span>
    <span className="desk:sr-only broad:not-sr-only">{children}</span>
  </>
);

/**
 * A closed section inside a block or a sheet: its name as a small button, and under it more of what is already there. `open` opens it;
 * when it stops being true, what the person has in front of them stays. `list`: it holds rows, and a save in one of them
 * leaves it open.
 * `ahead`: what is still to come, which a phone has as one row in the look of a forecast. `brief`: its label where a computer
 * has little room, heard whole.
 * `turned`: told when it is opened or closed. Open, its control says something else (`openLabel`): `rest` for the rest of a list, `less` for words of its own.
 */
export function Fold({ label, less, rest, open, list = false, ahead = false, brief, id, turned, children }: FoldLabel & { turned?: (open: boolean) => void; open?: boolean; list?: boolean; ahead?: boolean; brief?: string; id?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDetailsElement>(null);
  const say = useSay();
  // Inside something open, a save closes that; alone, it closes this.
  const outer = useSaved();
  const [first] = useState(open);
  useEffect(() => {
    if (open && box.current) box.current.open = true;
  }, [open]);
  const own = (done: Done) => {
    if (box.current) {
      if (box.current.contains(document.activeElement)) box.current.querySelector("summary")?.focus({ preventScroll: true });
      box.current.open = false;
    }
    say(done);
  };
  return (
    <details
      ref={box}
      id={id}
      open={first}
      className={`max-w-full under-top open:w-full ${ahead ? "phone:w-full" : ""}`}
      onKeyDown={shutByEscape}
      onToggle={(e) => e.target === e.currentTarget && turned?.(e.currentTarget.open)}
    >
      {/* The browser opens it by itself: which of the two is seen, and read, is of the style. */}
      <summary className={`list-none [&::-webkit-details-marker]:hidden ${button.tonal} ${ahead ? "group/ahead phone:foreseen phone:flex phone:justify-between phone:rounded-field phone:text-left phone:text-forecast" : ""}`}>
        <span className="[details[open]>summary>&]:hidden">{brief ? <Brief brief={brief}>{label}</Brief> : label}</span>
        <span className="hidden [details[open]>summary>&]:inline">{brief ? <Brief brief={openLabel(brief)}>{openLabel(label, { rest, less })}</Brief> : openLabel(label, { rest, less })}</span>
        {ahead ? <Icon name="down" size={18} className="transition-transform duration-fast desk:hidden [details[open]>summary>&]:rotate-180" /> : null}
      </summary>
      <div className="pt-1 pb-3 [&_form]:max-w-2xl">
        <Saved.Provider value={list ? null : (outer ?? own)}>{children}</Saved.Provider>
      </div>
    </details>
  );
}
