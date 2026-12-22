"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import { Icon, Spinner } from "./icons";
import { Notice } from "./notice";

export const OFFLINE = "Não consegui falar com o servidor. Confira a conexão e tente de novo.";

/** What the page has to say about the last action: done (with a way back, when there is one), or why it failed. */
export type Said = { text: string; undo?: () => Promise<string | null>; tick?: string } | { error: string } | null;

const Say = createContext<(said: Said) => void>(() => {});
export const useSay = () => useContext(Say);

/**
 * The `<main>` of a page and what stays at its foot: the line about the last action, and the action strip. The line has
 * no timer: it leaves with the next action, or with the view. With `beside`, a computer has two columns under the first
 * child (the page's head): the other children, and that section with the strip at its foot.
 */
export function Frame({ className, strip, beside, children }: { className: string; strip?: React.ReactNode; beside?: React.ReactNode; children: React.ReactNode }) {
  const address = `${usePathname()}?${useSearchParams()}`;
  const [last, setLast] = useState<{ said: Said; address: string }>({ said: null, address });
  const [undoing, start] = useTransition();
  const back = useRef<string | null>(null);
  const say = (said: Said) => setLast({ said, address });
  const said = last.address === address ? last.said : null;

  // Once what was undone is in its list again, the keyboard goes to it.
  useEffect(() => {
    if (undoing || back.current === null) return;
    const tick = back.current && document.querySelector<HTMLElement>(`[data-tick="${CSS.escape(back.current)}"]`);
    (tick || document.getElementById("conteudo"))?.focus({ preventScroll: !tick });
    back.current = null;
  }, [undoing]);

  const undo = (done: { undo?: () => Promise<string | null>; tick?: string }) =>
    start(async () => {
      const error = await (done.undo?.() ?? Promise.resolve(null)).catch(() => OFFLINE);
      back.current = error ? null : (done.tick ?? "");
      say(error ? { error } : { text: "Desfeito." });
    });

  const foot = (
    <div
      data-strip={strip ? "" : undefined}
      className={`sticky bottom-(--bar) z-10 -mx-(--gutter) ${strip || said ? "mt-auto" : "-mt-6"} ${beside ? "lg:mx-0" : ""}`}
    >
      <div role="status" className={`${said ? "px-3 pb-2" : ""} ${beside ? "" : "lg:mx-auto lg:max-w-md"}`}>
        {said && "error" in said ? <Notice kind="danger">{said.error}</Notice> : null}
        {said && "text" in said ? (
          <p className="flex min-h-13 items-center justify-between gap-3 rounded-card bg-ink py-1 pr-2 pl-4 text-label text-white">
            <span className="flex min-w-0 items-center gap-2">
              <Icon name="check" size={20} stroke={3} className="text-accent" />
              {said.text}
            </span>
            {said.undo ? (
              <button
                type="button"
                onClick={() => !undoing && undo(said)}
                aria-disabled={undoing}
                aria-busy={undoing}
                className="flex min-h-11 shrink-0 items-center gap-2 px-2 font-bold text-accent underline underline-offset-4 focus-visible:outline-accent"
              >
                {undoing ? <Spinner size={16} /> : null}
                Desfazer
              </button>
            ) : null}
          </p>
        ) : null}
      </div>
      {strip ? (
        <div className={`border-t border-line bg-white px-(--gutter) py-2.5 ${beside ? "lg:rounded-b-block lg:px-4 lg:py-4" : "lg:hidden"}`}>{strip}</div>
      ) : null}
    </div>
  );

  return (
    <Say.Provider value={say}>
      <main id="conteudo" tabIndex={-1} onSubmit={() => say(null)} className={`${className} ${beside ? "lg:grid lg:grid-cols-2 lg:grid-rows-[auto_1fr]" : ""}`}>
        {children}
        {beside ? (
          <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6 lg:rounded-block lg:border lg:border-line">
            {beside}
            {foot}
          </div>
        ) : (
          foot
        )}
      </main>
    </Say.Provider>
  );
}
