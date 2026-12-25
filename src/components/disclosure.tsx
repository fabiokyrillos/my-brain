"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { type ButtonKind, button } from "./button";
import { type Done, useSay } from "./done-line";
import { iconButton } from "./icon-button";
import { Icon } from "./icons";
import { Surface } from "./surface";
import { openLabel } from "@/lib/folds";

export const Saved = createContext<((done: Done) => void) | null>(null);
/** What a form calls after a save: closes what it was opened in, and says it. */
export const useSaved = () => useContext(Saved);

const FACES = { button: button.secondary, main: button.primary, tonal: button.tonal, more: iconButton.bare, edit: iconButton.bare };
/** What a control opens under a list is a form: it stands in a well. */
const Form = ({ children }: { children: React.ReactNode }) => (
  <Surface on="well" className="max-w-2xl">
    {children}
  </Surface>
);
const bare = "list-none [&::-webkit-details-marker]:hidden";

/**
 * A head with one control at its right, which opens something right under both. It is a `<details>`: the control is its
 * summary, laid over an invisible copy that keeps its place beside the head. Escape closes it. `wide`: on a computer it
 * is always open, without its control. A control with words goes above the head when there is no room for both, which
 * happens with large text.
 */
export function Disclosure({
  head,
  label,
  look = "button",
  open,
  wide = false,
  bare = false,
  id,
  children,
}: {
  head: React.ReactNode;
  /** The control's words, or its name when it is an icon ("more", "edit"). */
  label?: string;
  /** "main": the main action of the page; "tonal": the filters of a list, beside how many it holds. */
  look?: keyof typeof FACES;
  open?: boolean;
  wide?: boolean;
  /** What it opens has a ground already. */
  bare?: boolean;
  id?: string;
  children: React.ReactNode;
}) {
  const box = useRef<HTMLDetailsElement>(null);
  const say = useSay();
  const icon = look === "more" || look === "edit";
  const face = icon ? <Icon name={look === "more" ? "more" : "pencil"} /> : label;
  const looks = FACES[look];

  const close = () => {
    const from = box.current;
    if (!from) return;
    const inside = from.contains(document.activeElement);
    from.open = false;
    if (inside) from.querySelector("summary")?.focus();
  };

  return (
    <div id={id} data-wide={wide ? "" : undefined} className="relative flex scroll-mt-4 flex-col">
      <div className={`flex min-h-11 justify-between gap-2 ${icon ? "items-start" : "flex-wrap-reverse items-end"}`}>
        <div className={`min-w-0 self-center ${icon ? "flex-1" : "grow basis-24"}`}>{head}</div>
        <span aria-hidden className={`invisible ml-auto shrink-0 ${icon ? "" : "max-w-full"} ${looks}`}>
          {face}
        </span>
      </div>
      <details
        ref={box}
        open={open}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !box.current?.open) return;
          e.stopPropagation();
          close();
        }}
        onToggle={(e) => e.currentTarget.open && e.currentTarget.querySelector<HTMLElement>("[data-focus]")?.focus()}
      >
        <summary aria-label={icon ? label : undefined} className={`absolute top-0 right-0 max-w-full ${bare} ${looks}`}>
          {face}
        </summary>
        <div className="pt-3 pb-2">
          <Saved.Provider
            value={(done) => {
              close();
              say(done);
            }}
          >
            {bare ? children : <Form>{children}</Form>}
          </Saved.Provider>
        </div>
      </details>
    </div>
  );
}

/**
 * A head with more than one control: each opens its own form right under them, one at a time. A press on the open one, a
 * save and Escape close it.
 */
export function Controls({ head, items }: { head: React.ReactNode; items: { label: string; form: React.ReactNode }[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const controls = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const say = useSay();
  const form = items.find((i) => i.label === open)?.form;

  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLElement>("[data-focus]")?.focus();
  }, [open]);
  const close = () => {
    if (panel.current?.contains(document.activeElement)) controls.current?.querySelector<HTMLElement>("[aria-expanded=true]")?.focus();
    setOpen(null);
  };

  return (
    <div
      className="flex flex-col"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        e.stopPropagation();
        close();
      }}
    >
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 grow basis-24">{head}</div>
        <div ref={controls} className="flex flex-wrap gap-2">
          {items.map((i) => (
            <button key={i.label} type="button" aria-expanded={i.label === open} aria-controls={i.label === open ? id : undefined} onClick={() => setOpen(i.label === open ? null : i.label)} className={button.secondary}>
              {i.label}
            </button>
          ))}
        </div>
      </div>
      {form ? (
        <div ref={panel} id={id} className="pt-3 pb-2">
          <Saved.Provider
            value={(done) => {
              close();
              say(done);
            }}
          >
            <Form>{form}</Form>
          </Saved.Provider>
        </div>
      ) : null}
    </div>
  );
}

/** The rest of a list, and a label that begins with "Ver", have their pair; any other says what it reads when open. */
type FoldLabel = { label: string; rest: true; less?: undefined } | { label: `Ver ${string}`; rest?: undefined; less?: string } | { label: string; rest?: undefined; less: string };

/**
 * A closed section inside a block or something already open: its name as a small button, what it holds under it. `open` opens it;
 * when it stops being true, what the person has in front of them stays. `list`: it holds rows, not a form, and a save in
 * one of them leaves it open. `look`: that of a button, for a form that creates something and has no head beside it.
 * Open, its control says something else (`openLabel`): `rest` for the rest of a list, `less` for words of its own.
 */
export function Fold({ label, less, rest, open, list = false, look = "tonal", id, children }: FoldLabel & { open?: boolean; list?: boolean; look?: ButtonKind; id?: string; children: React.ReactNode }) {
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
      className="max-w-full scroll-mt-4 open:w-full"
      onToggle={(e) => look !== "tonal" && e.currentTarget.open && e.currentTarget.querySelector<HTMLElement>("[data-focus]")?.focus()}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !e.currentTarget.open) return;
        e.stopPropagation();
        e.currentTarget.open = false;
        e.currentTarget.querySelector("summary")?.focus();
      }}
    >
      {/* The browser opens it by itself: which of the two is seen, and read, is of the style. */}
      <summary className={`${bare} ${button[look]}`}>
        <span className="[details[open]>summary>&]:hidden">{label}</span>
        <span className="hidden [details[open]>summary>&]:inline">{openLabel(label, { rest, less })}</span>
      </summary>
      <div className={`${look === "tonal" ? "pt-1" : "pt-3"} pb-3 [&_form]:max-w-2xl`}>
        <Saved.Provider value={list ? null : (outer ?? own)}>{look === "tonal" ? children : <Form>{children}</Form>}</Saved.Provider>
      </div>
    </details>
  );
}
