import { usePathname, useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { type Asks, pagesOf } from "@/lib/areas";
import { kept, readLeft, watch } from "@/lib/tab-memory";

/** Where the person is, and the pages of that area, each leading to how it was left. It reads the address: a page that is built ahead has it in a `Suspense`. */
export function useAreaPages() {
  const [path, params] = [usePathname(), useSearchParams()];
  const left = readLeft(useSyncExternalStore(watch, kept, () => null));
  const asks: Asks = (name) => params.get(name)?.trim() ?? "";
  return { path, asks, left, pages: pagesOf(path, asks, left) };
}
