"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, startTransition, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { useActs } from "./acts";
import { Icon, Spinner } from "./icons";
import { arrived } from "./moves";
import { Again, Notice } from "./notice";
import { Pill, pillRoom } from "./pill";
import { ready } from "./scene";
import { placed } from "./second-press";
import { useTalk } from "./shell";
import { CHANGED_SINCE } from "@/lib/put-off";
import { firstLine } from "@/lib/talk";

export const OFFLINE = "Não consegui falar com o servidor. Confira a conexão e tente de novo.";
/** The same for a change of transactions: with no answer nobody knows whether it was done, and it does not say that nothing changed. */
export const OFFLINE_NOW = `${OFFLINE} Antes, veja na lista se eles já mudaram.`;

/** What the page has to say about the last action: done (with a way back, when there is one), or why it failed. `more`: what may be added to it, or the page that shows it. `gone`: the page to go to once it is undone, when this one goes with it. `removed`: the thing is not there any more. `made`: the id of what a list has now. `now`: what was saved, when it is undone only while the thing still says so. `over`: called once it can no longer be undone, as the line left with "Desfazer" not pressed. `retry`: tries again what failed. */
type More = { label: string; run: () => void; href?: undefined } | { label: string; href: string; run?: undefined };
export type Done = { text: string; more?: More; undo?: () => Promise<string | null>; tick?: string; gone?: string; removed?: boolean; made?: string; now?: object; over?: () => void };
export type Said = Done | { error: string; retry?: () => void; over?: () => void } | null;

const Say = createContext<(said: Said) => void>(() => {});
export const useSay = () => useContext(Say);

/** What an action has to say when it ends on another page: kept until that one is there to say it. */
let kept: { said: Said; address: string } | null = null;
const keep = (next: typeof kept) => {
  kept = next;
};
/** Of the lines with an `over`: those that left just now, and those that were undone. */
const leaves = new Map<() => void, ReturnType<typeof setTimeout>>();
const undone = new WeakSet<() => void>();
/** `address`: the page that it leads to, "/pagina?a=b". */
export const sayOn = (address: string, said: Said) => keep({ said, address: address.replace(/\?$/, "") });

const moreLook = "ml-auto flex min-h-control shrink-0 items-center px-2 font-semibold text-sun underline underline-offset-4 focus-visible:outline-sun";

/** What was done, and its way back. The page has one at its foot; what covers the page has its own. */
export function DoneLine({ text, more, undo, undoing, className = "" }: { text: string; more?: More; undo?: () => void; undoing: boolean; className?: string }) {
  return (
    <div className={`flex min-h-row flex-wrap items-center justify-between gap-x-3 rounded-card bg-night py-1 pr-2 pl-4 text-label text-on-night ${className}`}>
      <p className="flex min-h-control min-w-0 flex-1 basis-40 items-center gap-2 wrap-anywhere">
        <Icon name="check" size={20} stroke={3} className="text-sun" />
        <span className="line-clamp-3 min-w-0">{text}</span>
      </p>
      {more?.href ? (
        <Link href={more.href} className={moreLook}>
          {more.label}
        </Link>
      ) : more?.run ? (
        <button type="button" onClick={more.run} className={moreLook}>
          {more.label}
        </button>
      ) : null}
      {undo ? (
        <button
          type="button"
          onClick={() => !undoing && undo()}
          aria-disabled={undoing}
          aria-busy={undoing}
          className="ml-auto flex min-h-control shrink-0 items-center gap-2 px-2 font-semibold text-sun underline underline-offset-4 focus-visible:outline-sun"
        >
          {undoing ? <Spinner size={16} /> : null}
          Desfazer
        </button>
      ) : null}
    </div>
  );
}

/** What is said, and for a moment what was: the line that leaves is still there while it moves away. */
function useParting(said: Said) {
  const [last, setLast] = useState(said);
  if (said && said !== last) setLast(said);
  return { shown: said ?? last, leaving: !said && last !== null, gone: () => setLast(null) };
}

/**
 * The `<main>` of a page and what stays at its foot: the line about the last action and, above it, the pill of a phone (the
 * first that the page has as its `main`: acts.tsx). The line has
 * no timer: it leaves with the next action, or with the view. An answer of the conversation that was not seen has a line
 * of its own above it, so that neither takes the other's place, and "Desfazer" stays where it was.
 */
export function Frame({ className, children }: { className: string; children: React.ReactNode }) {
  const [path, query] = [usePathname(), useSearchParams().toString()];
  const address = query ? `${path}?${query}` : path;
  const { news, open } = useTalk();
  const main = useActs("main").filter((act) => !act.desk).at(0);
  const [last, setLast] = useState<{ said: Said; address: string }>(() => (kept?.address === address ? kept : { said: null, address }));
  const [undoing, start] = useTransition();
  const back = useRef<string | null>(null);
  const router = useRouter();
  const page = useRef<HTMLElement>(null);
  useState(ready);
  useLayoutEffect(() => {
    placed();
    arrived(page.current);
  }, [address]);
  const say = (said: Said) => {
    keep(null);
    setLast({ said, address });
  };
  // What an action left for this address, when it is another one of the page that is already here, or the one that it had
  // before: who goes on and comes back finds the line, not what was said the first time.
  if (kept?.address === address && kept !== last) setLast(kept);
  const said = last.address === address ? last.said : null;
  const { shown, leaving, gone } = useParting(said);

  useEffect(() => {
    if (kept?.address !== address) keep(null);
  }, [address]);

  // The line of `over` left for another one, or with the page: a moment later, as React may mount a page twice.
  const over = said?.over;
  useEffect(() => {
    if (!over) return;
    clearTimeout(leaves.get(over));
    return () => {
      leaves.set(
        over,
        setTimeout(() => {
          leaves.delete(over);
          if (!undone.has(over)) over();
        }),
      );
    };
  }, [over]);

  // Once what was undone is in its list again, the keyboard goes to it, but from the line of "Desfazer" only: who went on to something else stays there.
  useEffect(() => {
    if (undoing || back.current === null) return;
    const at = document.activeElement;
    if (at && at !== document.body && !at.closest("[data-line]")) {
      back.current = null;
      return;
    }
    // An item may be on the page twice, once for a phone and once for a computer.
    const tick = back.current && [...document.querySelectorAll<HTMLElement>(`[data-tick="${CSS.escape(back.current)}"]`)].find((t) => t.checkVisibility());
    (tick || document.getElementById("conteudo"))?.focus({ preventScroll: !tick });
    back.current = null;
  }, [undoing]);

  const undo = (done: Done) =>
    start(async () => {
      const error = await (done.undo?.() ?? Promise.resolve(null)).catch(() => OFFLINE);
      back.current = error ? null : (done.tick ?? "");
      if (!error && done.over) undone.add(done.over);
      if (error || !done.gone) return say(error ? { error, retry: error === CHANGED_SINCE ? undefined : () => undo(done), over: done.over } : { text: "Desfeito." });
      sayOn(done.gone, { text: "Desfeito." });
      startTransition(() => router.replace(done.gone!));
    });

  const foot = (
    <div data-still className={`pointer-events-none sticky bottom-(--bar) z-strip -mx-(--gutter) ${shown || news ? "mt-auto" : main ? "phone:mt-auto desk:-mt-section" : "-mt-section"}`}>
      {main ? (
        <div className={pillRoom}>
          <Pill key={main.label} act={main} />
        </div>
      ) : null}
      <div role="status" aria-atomic={false} className={`pointer-events-auto flex flex-col gap-2 desk:mx-auto desk:max-w-md ${shown || news ? "px-3 pb-2" : ""}`}>
        {news ? (
          <button
            type="button"
            onClick={(e) => open({ to: "read", from: e.currentTarget })}
            className="flex min-h-row w-full items-center gap-2 rounded-card bg-night py-1 pr-2 pl-4 text-left text-label text-on-night"
          >
            <Icon name="talk" size={20} stroke={2.2} className="text-sun" />
            <span className="min-w-0 flex-1 truncate">{firstLine(news.content)}</span>
            <span className="flex min-h-control shrink-0 items-center px-2 font-semibold text-sun underline underline-offset-4">Abrir</span>
          </button>
        ) : null}
        {shown ? (
          <div data-line data-leaving={leaving ? "" : undefined} inert={leaving} aria-hidden={leaving || undefined} onAnimationEnd={(e) => leaving && e.target === e.currentTarget && gone()}>
            {"error" in shown ? (
              <Notice kind="danger" action={shown.retry && <Again onPress={shown.retry} pending={undoing} />}>
                {shown.error}
              </Notice>
            ) : (
              <DoneLine text={shown.text} more={shown.more} undoing={undoing} undo={shown.undo && (() => undo(shown))} />
            )}
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <Say.Provider value={say}>
      <main ref={page} id="conteudo" tabIndex={-1} onSubmit={() => say(null)} className={className}>
        {children}
        {foot}
      </main>
    </Say.Provider>
  );
}
