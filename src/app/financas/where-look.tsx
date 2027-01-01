"use client";

import { createContext, startTransition, useContext, useId, useOptimistic, useRef, useState } from "react";
import { OFFLINE, useSay } from "@/components/done-line";
import { IconButton } from "@/components/icon-button";
import { Icon } from "@/components/icons";
import type { WhereMap } from "@/lib/where-map";
import { showWhereInList } from "./where-kept";

const Others = createContext<() => void>(() => {});

/** The block of the others, which opens the list on them. */
export const OthersButton = (props: React.ComponentProps<"button">) => <button type="button" {...props} onClick={useContext(Others)} />;

/**
 * "Para onde foi" as the map or as the list (`children`), with the button that goes from one to the other, kept on this
 * device and drawn by the server. Whether the map fits is a matter of width and of the size of the text, which only the page
 * knows: the least width that `fits` says is a query of the style, so that it is settled before anything is drawn. Where it
 * does not fit there is the list alone, and no button. `controls`: those of the list.
 */
export function MapOrList({ inList, fits, label, controls, map, children }: { inList: boolean; fits: Pick<WhereMap, "phone" | "desk"> | null; label: React.ReactNode; controls: React.ReactNode; map: React.ReactNode; children: React.ReactNode }) {
  const [list, choose] = useOptimistic(inList);
  const id = `onde${useId().replace(/[^a-z0-9]/gi, "")}`;
  const rows = useRef<HTMLDivElement>(null);
  const say = useSay();
  const show = (next: boolean, then?: () => void) =>
    startTransition(async () => {
      choose(next);
      if (then) requestAnimationFrame(then);
      await showWhereInList(next).catch(() => say({ error: OFFLINE }));
    });
  const others = () =>
    show(true, () => {
      const fold = rows.current?.querySelector("details");
      if (fold?.checkVisibility()) fold.open = true;
      rows.current?.focus({ preventScroll: true });
    });
  /** From the width that the map needs, on a phone and on a computer. */
  const from = (least: number | null, media: string) => (least === null ? "" : `@media ${media}{@container onde (min-width: ${least}rem){#${id} [data-switch]{display:block}#${id}:not([data-list]) [data-map]{display:block}#${id}:not([data-list]) [data-rows]{display:none}}}`);
  return (
    <div id={id} data-list={list || undefined} className="@container/onde flex min-w-0 flex-col gap-2">
      {fits ? <style>{`${from(fits.phone, "not ((min-width: 64rem) and (pointer: fine))")}${from(fits.desk, "(min-width: 64rem) and (pointer: fine)")}`}</style> : null}
      <div className="flex flex-wrap items-center gap-2 empty:hidden">
        {label}
        <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2">
          <div data-rows className="contents">
            {controls}
          </div>
          {map ? (
            <div data-switch className="hidden">
              <IconButton icon={list ? "grid" : "list"} name={list ? "Ver em mapa" : "Ver em lista"} onClick={() => show(!list)} />
            </div>
          ) : null}
        </div>
      </div>
      {map ? (
        <Others value={others}>
          <div data-map className="hidden">
            {map}
          </div>
        </Others>
      ) : null}
      <div ref={rows} data-rows tabIndex={-1} className="outline-none">
        {children}
      </div>
    </div>
  );
}

/** How a month stands to others, one at a time: a press goes on to the next, and round. Spending less is good, and the arrow and the words say it too. */
export function ComparedLabel({ said }: { said: { way: "more" | "less" | "same"; text: string }[] }) {
  const [at, setAt] = useState(0);
  const { way, text } = said[at % said.length];
  const words = (
    <>
      <Icon name="up" size={16} stroke={2.6} className={`shrink-0 ${{ more: "", less: "rotate-180", same: "rotate-90" }[way]}`} />
      <span aria-live="polite">{text}</span>
    </>
  );
  const look = `inline-flex items-center gap-1 rounded-panel bg-well px-3 py-1.5 text-left text-label ${{ more: "text-warning", less: "text-positive", same: "" }[way]}`;
  if (said.length < 2) return <p className={look}>{words}</p>;
  return (
    <button type="button" onClick={() => setAt(at + 1)} className="press group/label inline-flex min-h-control items-center rounded-panel">
      <span className={look}>{words}</span>
    </button>
  );
}
