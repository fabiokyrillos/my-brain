import Link from "next/link";
import { LinkPending } from "./link-pending";

export type Tab = { href: string; label: string; active: boolean };

/** The views of one page: links, in one line that scrolls sideways when it does not fit. */
export function Tabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  return (
    <nav aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
      {tabs.map((t) => (
        <Link
          key={t.label}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={`relative inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-label whitespace-nowrap ${t.active ? "border-ink bg-ink text-white" : "border-control bg-white"}`}
        >
          {t.label}
          <LinkPending />
        </Link>
      ))}
    </nav>
  );
}
