"use client";

import { createContext, startTransition, useContext, useId, useOptimistic, useRef, useState } from "react";
import { OFFLINE, useSay } from "@/components/done-line";
import { IconButton } from "@/components/icon-button";
import { Icon } from "@/components/icons";
import { showWhereInList } from "./where-kept";

const Others = createContext<() => void>(() => {});

/** The block of the others, which opens the list on them. */
export const OthersButton = (props: React.ComponentProps<"button">) => <button type="button" {...props} onClick={useContext(Others)} />;

/** An arrangement of the map, and the width, in rem, from which it is the one. */
type Drawn = { least: number; map: React.ReactNode };

/**
 * "Para onde foi" as the map or as the list (`children`), with the button that goes from one to the other, kept on this
 * device and drawn by the server. Which arrangement of the map fits is a matter of width and of the size of the text, which
 * only the page knows: each in `maps` comes with the least width from which it is the one, a query of the style, so that it is
 * settled before anything is drawn. Under the first there is the list alone, and no button. `controls`: those of the list.
 */
export function MapOrList({ inList, maps, label, controls, children }: { inList: boolean; maps: { phone: Drawn[]; desk: Drawn[] }; label: React.ReactNode; controls: React.ReactNode; children: React.ReactNode }) {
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
  /** Each arrangement from its width until that of the next, and the list until the first. */
  const rules = (drawn: Drawn[], size: string, media: string) => {
    if (drawn.length === 0) return "";
    const some = `@container onde (width >= ${drawn[0].least}rem){#${id} [data-switch]{display:block}#${id}:not([data-list]) [data-rows]{display:none}}`;
    const each = drawn.map(({ least }, i) => `@container onde (width >= ${least}rem)${i + 1 < drawn.length ? ` and (width < ${drawn[i + 1].least}rem)` : ""}{#${id}:not([data-list]) [data-map="${size}-${i}"]{display:block}}`);
    return `@media ${media}{${some}${each.join("")}}`;
  };
  const all = (["phone", "desk"] as const).flatMap((size) => maps[size].map(({ map }, i) => ({ key: `${size}-${i}`, map })));
  return (
    <div id={id} data-list={list || undefined} className="@container/onde flex min-w-0 flex-col gap-2">
      {all.length > 0 ? <style>{`${rules(maps.phone, "phone", "not ((min-width: 64rem) and (pointer: fine))")}${rules(maps.desk, "desk", "(min-width: 64rem) and (pointer: fine)")}`}</style> : null}
      <div className="flex flex-wrap items-center gap-2 empty:hidden">
        {label}
        <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2">
          <div data-rows className="contents">
            {controls}
          </div>
          {all.length > 0 ? (
            <div data-switch className="hidden">
              <IconButton icon={list ? "grid" : "list"} name={list ? "Ver em mapa" : "Ver em lista"} onClick={() => show(!list)} />
            </div>
          ) : null}
        </div>
      </div>
      <Others value={others}>
        {all.map(({ key, map }) => (
          <div key={key} data-map={key} className="hidden">
            {map}
          </div>
        ))}
      </Others>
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
