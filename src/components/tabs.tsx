"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { pill } from "./button";
import { LinkPending } from "./link-pending";

export type Tab = { href: string; label: string; active: boolean };

/** The views of one page: links, in one line that scrolls sideways when it does not fit. */
export function Tabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  const line = useRef<HTMLElement>(null);
  const active = tabs.find((t) => t.active)?.label;
  // The one in use is in view, even when it is the last of a line that does not fit.
  useEffect(() => {
    const on = line.current?.querySelector<HTMLElement>("[aria-current]");
    if (line.current && on) line.current.scrollLeft = on.offsetLeft - (line.current.clientWidth - on.offsetWidth) / 2;
  }, [active]);
  return (
    <nav ref={line} aria-label={label} className="relative -mx-(--gutter) flex shrink-0 gap-2 overflow-x-auto px-(--gutter) py-1 [scrollbar-width:none]">
      {tabs.map((t) => (
        <Link
          key={t.label}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={`${pill(t.active)} whitespace-nowrap`}
        >
          {t.label}
          <LinkPending />
        </Link>
      ))}
    </nav>
  );
}
