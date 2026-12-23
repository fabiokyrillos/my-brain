"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { isHigher } from "@/lib/releases";
import { button } from "./button";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";

/** The version of this build (next.config.ts). */
const VERSION = process.env.APP_VERSION ?? "";

/** At the end of the account and of the rail: which version this is, and the way to what changed. */
export function VersionLink({ className = "" }: { className?: string }) {
  const here = usePathname() === "/novidades";
  return (
    <Link href="/novidades" aria-current={here ? "page" : undefined} className={`relative inline-flex min-h-11 shrink-0 items-center text-meta text-muted ${className}`}>
      <span>
        My Brain {VERSION} · <span className="underline underline-offset-4">Novidades</span>
      </span>
      <LinkPending />
    </Link>
  );
}

// The highest version whose news were seen or put away on this device. The browser may refuse to keep it: then it is known until the next load.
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

/** On Hoje, once for each version and device: gone when "Novidades" is opened, or when it is closed. */
export function NewsLine() {
  if (!useSyncExternalStore(watch, isNews, () => false)) return null;
  const close = () => {
    markSeen();
    document.getElementById("conteudo")?.focus({ preventScroll: true });
  };
  return (
    <div className="flex min-h-13 flex-wrap items-center gap-x-3 rounded-field border border-line bg-white py-1 pr-1 pl-3">
      <p className="min-w-0 flex-1 basis-40 wrap-anywhere">Novidades na versão {VERSION}</p>
      <div className="ml-auto flex items-center gap-1">
        <Link href="/novidades" aria-label="Ver as novidades" className={`relative px-2 ${button.text}`}>
          Ver
          <LinkPending />
        </Link>
        <button type="button" onClick={close} aria-label="Fechar o aviso de novidades" title="Fechar" className="grid size-11 cursor-pointer place-items-center rounded-full">
          <Icon name="close" size={20} />
        </button>
      </div>
    </div>
  );
}

/** On "Novidades": this version was seen. */
export function NewsSeen() {
  useEffect(markSeen, []);
  return null;
}
