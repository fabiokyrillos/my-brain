"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { pill } from "./button";
import { LinkPending } from "./link-pending";

export type Tab = { href: string; label: string; active: boolean };

/** The one in use is in view, even when it is the last of a line that does not fit. */
function useInView(tabs: Tab[]) {
  const line = useRef<HTMLElement>(null);
  const active = tabs.find((t) => t.active)?.label;
  useEffect(() => {
    const on = line.current?.querySelector<HTMLElement>("[aria-current]");
    if (line.current && on) line.current.scrollLeft = on.offsetLeft - (line.current.clientWidth - on.offsetWidth) / 2;
  }, [active]);
  return line;
}

/** The views of one page: links, in one line that scrolls sideways when it does not fit. */
export function Tabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  return (
    <nav ref={useInView(tabs)} aria-label={label} className="relative -mx-(--gutter) flex shrink-0 gap-2 overflow-x-auto px-(--gutter) py-1 [scrollbar-width:none]">
      {tabs.map((t) => (
        <Link key={t.label} href={t.href} aria-current={t.active ? "page" : undefined} className={`${pill(t.active)} whitespace-nowrap`}>
          {t.label}
          <LinkPending />
        </Link>
      ))}
    </nav>
  );
}

/**
 * The second level of choice, under the tabs or inside a block: one track, with the option in use as a white pill. `stay`:
 * it changes only its own block, down a page, which does not go back to its top.
 */
export function Segments({ label, tabs, stay = false }: { label: string; tabs: Tab[]; stay?: boolean }) {
  return (
    <nav
      ref={useInView(tabs)}
      aria-label={label}
      className="relative flex max-w-full shrink-0 self-start overflow-x-auto rounded-full bg-surface p-1 [scrollbar-width:none] narrow:w-full in-[section]:bg-line"
    >
      {tabs.map((t) => (
        <Link
          key={t.label}
          href={t.href}
          scroll={stay ? false : undefined}
          aria-current={t.active ? "true" : undefined}
          className={`relative inline-flex min-h-11 grow shrink-0 items-center justify-center rounded-full px-4 text-label whitespace-nowrap outline-offset-[-2px]! wide:min-w-28 ${t.active ? "bg-white font-bold" : "text-muted"}`}
        >
          {t.label}
          <LinkPending />
        </Link>
      ))}
    </nav>
  );
}
