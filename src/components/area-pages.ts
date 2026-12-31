import { usePathname, useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { type Asks, pagesOf } from "@/lib/areas";
import { kept, readLeft, watch } from "@/lib/tab-memory";
import { useAim } from "./scene";

/** What an address says, or the one of the tab that was just pressed, which is the one in use from then on. */
export function useAsked(): { path: string; asks: Asks } {
  const [path, params, aim] = [usePathname(), useSearchParams(), useAim()];
  const to = aim === null ? null : new URL(aim, "http://app");
  return { path: to?.pathname ?? path, asks: (name) => (to?.searchParams ?? params).get(name)?.trim() ?? "" };
}

/** Where the person is, and the pages of that area, each leading to how it was left. It reads the address: a page that is built ahead has it in a `Suspense`. */
export function useAreaPages() {
  const [path, params] = [usePathname(), useSearchParams()];
  const left = readLeft(useSyncExternalStore(watch, kept, () => null));
  const asks: Asks = (name) => params.get(name)?.trim() ?? "";
  const next = useAsked();
  const inUse = pagesOf(next.path, next.asks).find((page) => page.active)?.label;
  const pages = pagesOf(path, asks, left);
  // Another area that was pressed changes no tab of this one.
  return { path, asks, left, pages: pages.some((page) => page.label === inUse) ? pages.map((page) => ({ ...page, active: page.label === inUse })) : pages };
}
