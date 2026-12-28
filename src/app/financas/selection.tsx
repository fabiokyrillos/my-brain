"use client";

import { useRouter } from "next/navigation";
import { flushSync } from "react-dom";
import { useEffect, useRef, useState, useTransition } from "react";
import { button } from "@/components/button";
import { Fold } from "@/components/fold";
import { OFFLINE, sayOn, useSay } from "@/components/done-line";
import { useLeave } from "@/components/leave";
import { useTalk } from "@/components/shell";
import { WorkButton } from "@/components/submit-button";
import { Surface } from "@/components/surface";
import { MANY, SELECTION_CHANGED, type Summary, amountsOf, thousands } from "@/lib/bulk";
import type { Category } from "@/lib/finance";
import { LIST } from "@/lib/money-views";
import { type Before, openMany, putBackMany } from "./many-actions";
import { EditMany } from "./edit-many";
import { type Line, SELECT, Transactions } from "./transactions";

/**
 * "Selecionar": the same list, to choose from. What is chosen is only here: another period, search or filter is another
 * `Selection`, another order is not. `at`: the address without the selection, "mes=…&q=…"; `offer`: how many "Escolher os N" chooses, none
 * when they could not all be gathered; `about`: the line above the list.
 */
export function Selection({
  rows,
  later,
  sorts,
  year,
  at,
  own,
  about,
  offer,
  categories,
  empty,
}: {
  rows: Line[];
  later: Line[];
  sorts?: React.ComponentProps<typeof Transactions>["sorts"];
  year?: string;
  at: string;
  /** The address of the list. */
  own: string;
  about: string;
  offer: number | null;
  categories: Category[];
  /** What stands where the list would be. */
  empty: React.ReactNode;
}) {
  const router = useRouter();
  const say = useSay();
  const { news } = useTalk();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [sheet, setSheet] = useState<{ ids: string[]; summary: Summary } | null>(null);
  const [opening, start] = useTransition();
  const edit = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  /** The change may leave the list with nothing, and then "Selecionar" goes, with the focus on it: the heading takes it. */
  const remember = useLeave(box);
  /** The person may have gone to another page while the change was being made. */
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);
  const [toggle] = useState(() => (id: string) => {
    say(null);
    setPicked((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  });

  // One that has left the list, as the page was drawn again, is no longer chosen.
  const chosen = [...later, ...rows].filter((r) => picked.has(r.id));
  const n = chosen.length;
  const { spent, received } = amountsOf(chosen);
  const every = rows.length > 0 && rows.every((r) => picked.has(r.id));
  const choice = { chosen: picked, toggle };

  const changed = () => {
    setSheet(null);
    setPicked(new Set());
    say({ error: SELECTION_CHANGED });
    document.getElementById(SELECT)?.focus();
  };
  const open = () => {
    say(null);
    const ids = chosen.map((r) => r.id);
    start(async () => {
      const done = await openMany(at, ids).catch(() => ({ error: OFFLINE }));
      if ("changed" in done) changed();
      else if ("error" in done) say({ ...done, retry: open });
      else setSheet({ ids, summary: done.summary });
    });
  };
  const done = (count: number, before: Before) => {
    if (left.current) return;
    // Out of the page at once, as what is behind an open dialog takes no focus.
    flushSync(() => setSheet(null));
    remember();
    document.getElementById(SELECT)?.focus();
    sayOn(`${LIST}?${new URLSearchParams(at)}`, { text: count === 1 ? "1 lançamento mudado" : `${count} lançamentos mudados`, undo: () => putBackMany(before) });
    router.replace(`${LIST}?${at}`, { scroll: false });
  };

  return (
    <div ref={box} className="flex flex-col gap-2">
      <div className="flex min-h-control flex-wrap items-center justify-between gap-x-4">
        <p className="min-w-0 flex-1 basis-28 text-label">{about}</p>
        {offer ? (
          <button
            type="button"
            onClick={() => {
              say(null);
              setPicked(every ? new Set() : new Set([...picked, ...rows.map((r) => r.id)]));
            }}
            className={`ml-auto ${button.tonal}`}
          >
            {every ? "Tirar todos" : offer === 1 ? "Escolher" : `Escolher os ${thousands(offer)}`}
          </button>
        ) : null}
      </div>

      <p role="status" className="sr-only">
        {n > 0 ? [n === 1 ? "1 escolhido" : `${thousands(n)} escolhidos`, spent, received].filter(Boolean).join(", ") : ""}
      </p>
      {/* First for the keyboard, so that it need not go through the whole list; at the foot for the eye. */}
      {n > 0 ? (
        <Surface room="py-2 pr-2 pl-[min(1rem,4vw)]" className={`sticky z-picked order-last flex flex-wrap items-center gap-x-4 gap-y-1 ${news ? "bottom-[calc(var(--bar)+4.25rem)]" : "bottom-[calc(var(--bar)+0.5rem)]"}`}>
          <div className="min-w-0 flex-1 basis-28 wrap-anywhere">
            <p className="fit-body/8 font-semibold">{n === 1 ? "1 escolhido" : `${thousands(n)} escolhidos`}</p>
            <p className="flex flex-wrap gap-x-3 text-label fit-label/5.25">
              {n > MANY ? (
                <span className="text-warning">No máximo {MANY} de uma vez.</span>
              ) : (
                <>
                  {spent ? <span className="whitespace-nowrap">{spent}</span> : null}
                  {received ? <span className="whitespace-nowrap text-positive">{received}</span> : null}
                </>
              )}
            </p>
          </div>
          <WorkButton ref={edit} kind="primary" pending={opening} disabled={n > MANY} onClick={open} className="ml-auto max-w-full disabled:cursor-default">
            {n === 1 ? "Editar" : `Editar os ${thousands(n)}`}
          </WorkButton>
        </Surface>
      ) : null}

      {later.length > 0 ? (
        <Fold list label={later.length === 1 ? "Ver o lançamento por vir" : `Ver os ${later.length} lançamentos por vir`}>
          <Transactions rows={later} year={year} later choice={choice} at={own} />
        </Fold>
      ) : null}
      {rows.length > 0 ? <Transactions rows={rows} year={year} choice={choice} sorts={sorts} at={own} /> : empty}

      {sheet ? (
        <EditMany
          at={at}
          {...sheet}
          categories={categories}
          changed={changed}
          done={done}
          closed={() => {
            setSheet(null);
            // After a change the focus is already elsewhere: this is told a moment after the sheet closes.
            if (document.activeElement === document.body) edit.current?.focus({ preventScroll: true });
          }}
        />
      ) : null}
    </div>
  );
}
