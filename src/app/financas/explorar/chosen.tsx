"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { pill } from "@/components/button";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";

const chip = "max-w-full gap-2 rounded-[22px]! py-1.5 wrap-anywhere";

/**
 * What the page is about: its kind, and a chip for each filter, which a press takes away. What was pressed leaves the
 * page, a chip or the row that became one: when the keyboard was on it, the focus comes here.
 */
export function Chosen({ kind, chips }: { kind: string; chips: { label: string; href: string }[] }) {
  const box = useRef<HTMLUListElement>(null);
  const shown = [kind, ...chips.map((c) => c.label)].join("\n");
  const before = useRef(shown);
  useEffect(() => {
    if (before.current === shown) return;
    before.current = shown;
    if (document.activeElement === document.body) box.current?.focus({ preventScroll: true });
  }, [shown]);
  return (
    <ul ref={box} tabIndex={-1} aria-label="O que está escolhido" className="flex flex-wrap gap-2 rounded-[22px]">
      <li className={`${pill(false)} ${chip} border-surface! bg-surface!`}>{kind}</li>
      {chips.map((c) => (
        <li key={c.label} className="flex max-w-full">
          <Link href={c.href} scroll={false} aria-label={`Tirar ${c.label}`} className={`${pill(false)} ${chip} pr-3`}>
            <span className="min-w-0">{c.label}</span>
            <Icon name="close" size={16} className="shrink-0" />
            <LinkPending />
          </Link>
        </li>
      ))}
    </ul>
  );
}
