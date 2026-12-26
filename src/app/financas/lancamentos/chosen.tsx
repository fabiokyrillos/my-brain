"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { button } from "@/components/button";
import { FilterChip } from "@/components/filter-chip";
import { LinkPending } from "@/components/link-pending";
import { FILTERS } from "@/lib/money-views";

/**
 * A chip for each filter, after that of the period: a press takes it away. `clear`: where "Limpar filtros" leads, which
 * takes them all, and the search, while there is any. What was pressed leaves the page, one of these or the row that became
 * a chip: when the keyboard was on it, the focus comes to the chips, or to the period when none is left.
 */
export function Chosen({ chips, clear }: { chips: { of: string; label: string; href: string }[]; clear: string | null }) {
  const box = useRef<HTMLUListElement>(null);
  const shown = [...chips.map((c) => c.label), ...(clear ? ["Limpar"] : [])].join("\n");
  const before = useRef(shown);
  useEffect(() => {
    if (before.current === shown) return;
    before.current = shown;
    if (document.activeElement !== document.body) return;
    // With none left, the period: beside them, or, on a computer, at the top.
    const to = shown ? box.current : [box.current?.previousElementSibling, document.querySelector("[data-desk] h2 button")].find((e): e is HTMLElement => e instanceof HTMLElement && e.checkVisibility());
    to?.focus({ preventScroll: true });
  }, [shown]);
  return (
    <ul ref={box} tabIndex={-1} aria-label="Filtros em uso" className="flex min-w-0 flex-wrap gap-2 rounded-panel empty:hidden">
      {chips.map((c) => (
        <li key={c.of} className="flex max-w-full">
          <FilterChip label={c.label} name={`Tirar ${c.label}`} href={c.href} />
        </li>
      ))}
      {clear ? (
        <li key="clear" className="flex px-2">
          <Link href={clear} scroll={false} onClick={() => document.querySelectorAll<HTMLFormElement>(`form[name=${FILTERS}]`).forEach((f) => f.reset())} className={`${button.tonal} whitespace-nowrap`}>
            Limpar filtros
            <LinkPending />
          </Link>
        </li>
      ) : null}
    </ul>
  );
}
