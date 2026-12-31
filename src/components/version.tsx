"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { isHigher } from "@/lib/releases";
import { Badge } from "./badge";
import { IconButton } from "./icon-button";
import { LinkPending } from "./link-pending";

/** The version of this build (next.config.ts). */
const VERSION = process.env.APP_VERSION ?? "";

/** At the end of the rail: which version this is, and the way to what changed. The account of a phone has a line of its own for it. */
export function VersionLink() {
  const here = usePathname() === "/novidades";
  const news = useNews();
  return (
    <Link href="/novidades" aria-current={here ? "page" : undefined} className="press relative inline-flex min-h-control shrink-0 items-center px-3 text-meta text-on-night-muted">
      <span>
        My Brain {VERSION} · <span className="underline underline-offset-4">Novidades</span>
        {news ? (
          <>
            <span aria-hidden className="ml-1.5 inline-block size-2 rounded-full bg-sun" />
            <span className="sr-only">, para ver</span>
          </>
        ) : null}
      </span>
      <LinkPending />
    </Link>
  );
}

// The highest version whose news were seen on this device. The browser may refuse to keep it: then it is known until the next load.
const SEEN = "novidades-vistas";
let here = "";
const listeners = new Set<() => void>();
const highest = (a: string, b: string) => (!/^\d+\.\d+\.\d+$/.test(b) || (a && !isHigher(b, a)) ? a : b);
const seen = () => {
  try {
    return highest(here, localStorage.getItem(SEEN) ?? "");
  } catch {
    return here;
  }
};
const markSeen = () => {
  const next = highest(seen(), VERSION);
  here = next;
  try {
    localStorage.setItem(SEEN, next);
  } catch {}
  listeners.forEach((changed) => changed());
};
const watch = (changed: () => void) => {
  listeners.add(changed);
  addEventListener("storage", changed);
  return () => {
    listeners.delete(changed);
    removeEventListener("storage", changed);
  };
};
const isNews = () => !seen() || isHigher(VERSION, seen());

/** Whether this device has not opened the news of this version. The server never knows: it says that there are none. */
const useNews = () => useSyncExternalStore(watch, isNews, () => false);

/** The way to "Conta" on a phone, with a dot while there are news to see. */
export function AccountButton({ night = false }: { night?: boolean }) {
  const news = useNews();
  return (
    <IconButton look={night ? "night" : "raised"} href="/mais" name={news ? "Conta, novidades para ver" : "Conta"} icon="person">
      {news ? <span aria-hidden className={`absolute top-0 right-0 size-3 rounded-full ring-2 ${night ? "bg-sun ring-night" : "bg-night ring-paper"}`} /> : null}
    </IconButton>
  );
}

/** In "Conta", at the end of the line that leads to them. */
export const NewsBadge = () => (useNews() ? <Badge>Nova</Badge> : null);

/** On "Novidades": this version was seen. */
export function NewsSeen() {
  useEffect(markSeen, []);
  return null;
}
