"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { button } from "./button";
import { useSay } from "./done-line";
import { Icon } from "./icons";

const Saved = createContext<((said: string) => void) | null>(null);
/** What a form calls after a save: closes what it was opened in, and says it. */
export const useSaved = () => useContext(Saved);

const round = "grid size-11 place-items-center rounded-full";
const FACES = { button: button.secondary, link: button.text, more: round, edit: round };
const bare = "cursor-pointer list-none [&::-webkit-details-marker]:hidden";

/**
 * A head with one control at its right, which opens something right under both. It is a `<details>`: the control is its
 * summary, laid over an invisible copy that keeps its place beside the head. With `look="line"` the head itself is what
 * opens. Escape closes it. `wide`: on a computer it is always open, without its control.
 */
export function Disclosure({
  head,
  label,
  look = "button",
  open,
  wide = false,
  id,
  children,
}: {
  head: React.ReactNode;
  /** The control's words, or its name when it is an icon ("more", "edit"). */
  label?: string;
  look?: keyof typeof FACES | "line";
  open?: boolean;
  wide?: boolean;
  id?: string;
  children: React.ReactNode;
}) {
  const box = useRef<HTMLDetailsElement>(null);
  const say = useSay();
  const icon = look === "more" || look === "edit";
  const face = icon ? <Icon name={look === "more" ? "more" : "pencil"} /> : label;
  const looks = look === "line" ? "" : FACES[look];

  const close = () => {
    const from = box.current;
    if (!from) return;
    const inside = from.contains(document.activeElement);
    from.open = false;
    if (inside) from.querySelector("summary")?.focus();
  };

  return (
    <div id={id} data-wide={wide ? "" : undefined} className="relative flex scroll-mt-4 flex-col">
      {look === "line" ? null : (
        <div className="flex min-h-11 items-start justify-between gap-2">
          <div className="min-w-0 flex-1 self-center">{head}</div>
          <span aria-hidden className={`invisible shrink-0 ${looks}`}>
            {face}
          </span>
        </div>
      )}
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
        {look === "line" ? (
          <summary className={`flex items-center gap-2 ${bare}`}>
            <div className="min-w-0 flex-1">{head}</div>
            <Icon name="down" size={16} className="text-muted in-open:rotate-180" />
          </summary>
        ) : (
          <summary aria-label={icon ? label : undefined} className={`absolute top-0 right-0 ${bare} ${looks}`}>
            {face}
          </summary>
        )}
        <div className="pt-3 pb-2 [&_form]:max-w-2xl">
          <Saved.Provider
            value={(said) => {
              close();
              say({ text: said });
            }}
          >
            {children}
          </Saved.Provider>
        </div>
      </details>
    </div>
  );
}

/**
 * A closed section inside a block or something already open: its name as a link, what it holds under it. `open` opens it;
 * when it stops being true, what the person has in front of them stays.
 */
export function Fold({ label, open, id, children }: { label: string; open?: boolean; id?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDetailsElement>(null);
  const say = useSay();
  // Inside something open, a save closes that; alone, it closes this.
  const outer = useSaved();
  const [first] = useState(open);
  useEffect(() => {
    if (open && box.current) box.current.open = true;
  }, [open]);
  const own = (said: string) => {
    if (box.current) box.current.open = false;
    say({ text: said });
  };
  return (
    <details
      ref={box}
      id={id}
      open={first}
      className="scroll-mt-4"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !e.currentTarget.open) return;
        e.stopPropagation();
        e.currentTarget.open = false;
        e.currentTarget.querySelector("summary")?.focus();
      }}
    >
      <summary className={`${bare} ${button.text}`}>{label}</summary>
      <div className="pt-1 pb-3 [&_form]:max-w-2xl">
        <Saved.Provider value={outer ?? own}>{children}</Saved.Provider>
      </div>
    </details>
  );
}
