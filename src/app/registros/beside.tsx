"use client";

import { useLayoutEffect, useRef } from "react";

/** What is open when it is the form of a new record. */
export const NEW = "novo";

/**
 * The list and the record that is open (`open`, its id), or the form of a new one. With room for both they stand side by side, the list at the left
 * where it was. Without it the record takes the page, from its top, and the way back finds the list as it was left.
 */
export function Beside({ open, list, record }: { open: string | null; list: React.ReactNode; record: React.ReactNode }) {
  const side = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const was = useRef(open);
  /** The card pressed last, where it stood in the window at the last press, and how far down the page was then. */
  const at = useRef<{ card: HTMLElement; top: number; scroll: number } | null>(null);
  /** How far down the list was when a record took its place. */
  const left = useRef<number | null>(null);

  useLayoutEffect(() => {
    const before = was.current;
    if (before === open) return;
    was.current = open;
    const card = at.current?.card.isConnected ? at.current.card : null;
    if (!side.current?.checkVisibility()) {
      left.current ??= at.current?.scroll ?? 0;
      window.scrollTo(0, 0);
      page.current?.focus({ preventScroll: true });
      return;
    }
    if (left.current !== null) window.scrollTo(0, left.current);
    // The cards change their height with the width of the list: the one pressed stays under the hand.
    else if (card && at.current && Math.abs(window.scrollY - at.current.scroll) < 2) window.scrollBy(0, card.getBoundingClientRect().top - at.current.top);
    left.current = null;
    if (open !== NEW && before !== NEW) {
      if (!open) card?.focus({ preventScroll: true });
      return;
    }
    // Into the form; and out of it to the record that it made, or to what opened it, unless the conversation has the focus.
    if (document.activeElement !== document.body && open !== NEW) return;
    const to = open === NEW ? page.current?.querySelector<HTMLElement>("[data-focus]") : (page.current ?? [...document.querySelectorAll<HTMLElement>("[data-new]")].find((e) => e.checkVisibility()));
    to?.focus({ preventScroll: true });
  }, [open]);

  return (
    <div
      onClickCapture={(e) => {
        const card = (e.target as Element).closest<HTMLElement>("li h3 a") ?? at.current?.card;
        if (card && left.current === null) at.current = { card, top: card.getBoundingClientRect().top, scroll: window.scrollY };
      }}
      className={`${open ? "wide:grid wide:grid-cols-[minmax(0,min(23.75rem,45%))_minmax(0,1fr)] wide:items-start wide:gap-6" : "contents"} ${open === NEW ? "narrow:flex narrow:grow narrow:flex-col" : ""}`}
    >
      <div
        ref={side}
        className={`flex min-w-0 flex-col gap-6 ${open ? "narrow:hidden" : ""}`}
      >
        {list}
      </div>
      {open ? (
        <div
          key={open}
          ref={page}
          tabIndex={-1}
          // The form has its button at its foot, which is in sight also under the head of the page.
          className={`min-w-0 outline-none narrow:flex narrow:grow narrow:flex-col wide:sticky wide:top-4 ${open === NEW ? "wide:max-h-[calc(100dvh-7.5rem)]" : "wide:max-h-[calc(100dvh-2rem)]"} wide:overflow-y-auto wide:rounded-card wide:border wide:border-line wide:bg-card wide:shadow-e1 wide:p-5`}
        >
          {record}
        </div>
      ) : null}
    </div>
  );
}
