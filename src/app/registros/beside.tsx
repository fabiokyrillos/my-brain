"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * The list and the record that is open (`open`, its id). With room for both they stand side by side, the list at the left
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
    if (was.current === open) return;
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
    if (!open) card?.focus({ preventScroll: true });
  }, [open]);

  return (
    <div
      onClickCapture={(e) => {
        const card = (e.target as Element).closest<HTMLElement>("li h3 a") ?? at.current?.card;
        if (card && left.current === null) at.current = { card, top: card.getBoundingClientRect().top, scroll: window.scrollY };
      }}
      className={open ? "wide:grid wide:grid-cols-[minmax(0,min(23.75rem,45%))_minmax(0,1fr)] wide:items-start wide:gap-6" : "contents"}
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
          className="min-w-0 outline-none wide:sticky wide:top-4 wide:max-h-[calc(100dvh-2rem)] wide:overflow-y-auto wide:rounded-block wide:border wide:border-line wide:bg-white wide:p-5"
        >
          {record}
        </div>
      ) : null}
    </div>
  );
}
