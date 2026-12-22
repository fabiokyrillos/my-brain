"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { button } from "@/components/button";
import { Icon } from "@/components/icons";
import { Paper, type PaperWords } from "@/components/paper";
import { counted } from "@/lib/text";

/** With more than these, the segments would be too thin to count. */
const SEGMENTS = 30;
/** How far a finger goes, in px, for a swipe. */
const SWIPE = 48;
const outline = `${button.secondary} border-white! bg-ink! text-white!`;

/** "Rever o ano": the papers of a year over the whole app, one at a time, in the order they are given, and a last screen. */
export function Review({ year, papers, closed }: { year: number; papers: PaperWords[]; closed: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const paper = useRef<HTMLElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const end = useRef<HTMLHeadingElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [place, setPlace] = useState({ at: 0, from: "1.5rem" });
  const count = papers.length;
  const at = Math.min(place.at, count);
  const over = at === count;

  const go = (to: number) => setPlace({ at: Math.min(Math.max(to, 0), count), from: to < at ? "-1.5rem" : "1.5rem" });
  const close = () => box.current?.close();

  useLayoutEffect(() => {
    box.current?.showModal();
  }, []);
  // The buttons of the papers go with the last one, and come back with "Ver de novo": the keyboard follows them.
  useEffect(() => {
    (over ? end : next).current?.focus();
  }, [over]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    // What the page has open under it would close too.
    if (e.key === "Escape") e.stopPropagation();
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const down = { ArrowDown: 64, ArrowUp: -64 }[e.key];
    if (e.key === "ArrowRight") go(at + 1);
    else if (e.key === "ArrowLeft") go(at - 1);
    else if (down) paper.current?.scrollBy({ top: down });
    else return;
    e.preventDefault();
  };

  return (
    <dialog
      ref={box}
      data-whole
      aria-label="Rever o ano"
      onClose={closed}
      onKeyDown={onKeyDown}
      onTouchStart={(e) => {
        touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const [x, y] = [e.changedTouches[0].clientX - touch.current.x, e.changedTouches[0].clientY - touch.current.y];
        touch.current = null;
        if (Math.abs(x) > SWIPE && Math.abs(x) > Math.abs(y) * 1.5) go(x < 0 ? at + 1 : at - 1);
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none touch-pan-y flex-col overflow-hidden bg-ink pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-white open:flex"
    >
      <div className="flex shrink-0 flex-col gap-1 px-4 pt-4">
        {count > SEGMENTS ? (
          <div aria-hidden className="h-1 overflow-hidden rounded-full bg-muted">
            <div className={`h-full rounded-full ${over ? "bg-white" : "bg-accent"}`} style={{ width: `${(Math.min(at + 1, count) / count) * 100}%` }} />
          </div>
        ) : (
          <div aria-hidden className="flex gap-1">
            {papers.map((p, i) => (
              <span key={p.id} className={`h-1 flex-1 rounded-full ${i < at ? "bg-white" : i === at ? "bg-accent" : "bg-muted"}`} />
            ))}
          </div>
        )}
        <div className="flex min-h-11 items-center justify-between gap-3">
          <p className="text-label">{over ? year : `${year} · ${at + 1} de ${count}`}</p>
          <button type="button" aria-label="Fechar" onClick={close} className="-mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full">
            <Icon name="close" />
          </button>
        </div>
      </div>

      {over ? (
        <div className="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto p-6 text-center *:first:mt-auto *:last:mb-auto">
          <h2 ref={end} tabIndex={-1} className="text-display outline-none">
            Foi um bom ano.
          </h2>
          <p>
            {counted(count, "momento", "momentos")} em {year}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-3">
            <button type="button" onClick={() => go(0)} className={`cursor-pointer ${outline}`}>
              Ver de novo
            </button>
            <button type="button" onClick={close} className={`cursor-pointer ${button.secondary} border-white!`}>
              Fechar
            </button>
          </div>
        </div>
      ) : (
        <>
          <div aria-live="polite" className="flex min-h-0 flex-1 items-center justify-center overflow-hidden px-6 py-5" style={{ "--from": place.from } as React.CSSProperties}>
            <Paper key={papers[at].id} ref={paper} size="full" words={papers[at]} className="max-w-xl animate-paper" />
          </div>
          <div className="mx-auto flex w-full max-w-xl shrink-0 flex-wrap gap-3 px-4 pb-4 *:flex-1">
            <button type="button" aria-disabled={at === 0} onClick={() => go(at - 1)} className={`cursor-pointer ${outline}`}>
              Anterior
            </button>
            <button ref={next} type="button" onClick={() => go(at + 1)} className={`cursor-pointer ${button.secondary} border-white!`}>
              Próximo
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
