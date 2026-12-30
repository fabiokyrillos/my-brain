"use client";

import { useId } from "react";
import { ORDER_HEADS, type Order, orderHead } from "@/lib/list-order";
import { Icon, Spinner } from "./icons";
import { useLive } from "./live-form";

/** What a head that sorts says: the way the rows stand now, when they stand by it, and the whole of its name for a screen reader; then the address of the other order, or, in a table that the page has whole, what puts it so (`press`). */
export type Sort = { sort?: "ascending" | "descending"; name: string } & ({ href: string; press?: undefined } | { press: () => void; href?: undefined });

/** The button of a head, over a table or over a list. The one in use is in ink, with an arrow that points the way of the values, up for what grows; the others have both arrows. `end`: over amounts, at the right. */
function SortButton({ label, sort, name, busy = false, press, end = false, className }: { label: string; sort?: Sort["sort"]; name: string; busy?: boolean; press: () => void; end?: boolean; className: string }) {
  // In the line of the words, so that the heads of a table stand on one line.
  const mark = `inline-block align-[-0.1875rem] ${end ? "mr-1" : "ml-1"}`;
  const arrow = busy ? <Spinner size={16} className={mark} /> : <Icon name={sort ? "up" : "sort"} size={16} className={`${mark} ${sort === "descending" ? "rotate-180" : ""}`} />;
  return (
    <button type="button" aria-label={name} onClick={press} className={`whitespace-nowrap hover:underline ${sort ? "font-semibold" : ""} ${className}`}>
      {end ? arrow : null}
      {label}
      {end ? null : arrow}
    </button>
  );
}

/**
 * The head of a column that puts the rows of its table in an order: a button, which changes the address (`href`) as a live
 * select does, or does it in place (`press`). `label`: the word it shows; `end`: over amounts, at the right of the column.
 */
export function SortHead({ label, sort, name, href, press, end = false, className }: Sort & { label: string; end?: boolean; className: string }) {
  const { busy, go } = useLive();
  const id = useId();
  return (
    <th scope="col" abbr={label} aria-sort={sort} className={`${className} ${sort ? "text-ink!" : ""}`}>
      <SortButton label={label} sort={sort} name={name} busy={busy === id} press={() => (href === undefined ? press() : go(id, href))} end={end} className="relative after:absolute after:-inset-x-1 after:-inset-y-3" />
    </th>
  );
}

/** The heads of a list that is no table, in one line over its rows: "Data" and "Nome" at the left, "Valor" at the right, over the amounts. The page has the whole list, so a press waits for nothing (`put`). */
export function OrderHeads({ order, put }: { order: Order; put: (next: Order) => void }) {
  return (
    <div role="group" aria-label="Ordem da lista" data-order-heads className="flex flex-wrap items-center gap-x-4 border-b border-line text-label text-muted">
      {ORDER_HEADS.map((head) => {
        const { next, sort, name } = orderHead(head, order);
        const end = head === "Valor";
        return <SortButton key={head} label={head} sort={sort} name={name} press={() => put(next)} end={end} className={`min-h-control min-w-control ${end ? "ml-auto text-right" : "text-left"} ${sort ? "text-ink" : ""}`} />;
      })}
    </div>
  );
}
