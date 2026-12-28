"use client";

import { useId } from "react";
import { Icon, Spinner } from "./icons";
import { useLive } from "./live-form";

/** What a head that sorts says: the way the rows stand now, when they stand by it, and the whole of its name for a screen reader; then the address of the other order, or, in a table that the page has whole, what puts it so (`press`). */
export type Sort = { sort?: "ascending" | "descending"; name: string } & ({ href: string; press?: undefined } | { press: () => void; href?: undefined });

/**
 * The head of a column that puts the rows of its table in an order: a button, which changes the address (`href`) as a live
 * select does, or does it in place (`press`). The one in use is in ink, with an arrow that points the way of the values, up for what grows; the others
 * have both arrows. `label`: the word it shows; `end`: over amounts, at the right of the column.
 */
export function SortHead({ label, sort, name, href, press, end = false, className }: Sort & { label: string; end?: boolean; className: string }) {
  const { busy, go } = useLive();
  const id = useId();
  // In the line of the words, so that the heads of a table stand on one line.
  const mark = `inline-block align-[-0.1875rem] ${end ? "mr-1" : "ml-1"}`;
  const arrow = busy === id ? <Spinner size={16} className={mark} /> : <Icon name={sort ? "up" : "sort"} size={16} className={`${mark} ${sort === "descending" ? "rotate-180" : ""}`} />;
  return (
    <th scope="col" abbr={label} aria-sort={sort} className={`${className} ${sort ? "text-ink!" : ""}`}>
      <button
        type="button"
        aria-label={name}
        onClick={() => (href === undefined ? press() : go(id, href))}
        className={`relative whitespace-nowrap after:absolute after:-inset-x-1 after:-inset-y-3 hover:underline ${sort ? "font-semibold" : ""}`}
      >
        {end ? arrow : null}
        {label}
        {end ? null : arrow}
      </button>
    </th>
  );
}
